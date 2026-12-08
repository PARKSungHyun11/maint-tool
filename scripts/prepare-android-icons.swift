import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png") as CFURL, nil)!
let image = CGImageSourceCreateImageAtIndex(source, 0, nil)!

// Build a monochrome mask image from the approved orange-on-black AIRCRAFT TIME artwork
// by converting pixel luminance directly into alpha of pure white pixels.
let srcWidth = image.width
let srcHeight = image.height
var rgba = [UInt8](repeating: 0, count: srcWidth * srcHeight * 4)
let readCtx = CGContext(data: &rgba, width: srcWidth, height: srcHeight, bitsPerComponent: 8, bytesPerRow: srcWidth * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
readCtx.draw(image, in: CGRect(x: 0, y: 0, width: srcWidth, height: srcHeight))
// The lettering is coloured (#E8642A), so stretch its brightest channel to full white for the mask.
var peak: UInt8 = 1
for idx in stride(from: 0, to: rgba.count, by: 4) { peak = max(peak, rgba[idx], rgba[idx + 1], rgba[idx + 2]) }
for idx in stride(from: 0, to: rgba.count, by: 4) {
  let lum = UInt8(min(255, Int(max(rgba[idx], max(rgba[idx + 1], rgba[idx + 2]))) * 255 / Int(peak)))
  rgba[idx] = lum
  rgba[idx + 1] = lum
  rgba[idx + 2] = lum
  rgba[idx + 3] = lum
}
let monoSource = readCtx.makeImage()!

let densities = [("ldpi", 36), ("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]
for (density, size) in densities {
  for name in ["ic_launcher", "ic_launcher_round", "ic_launcher_foreground", "ic_launcher_monochrome"] {
    let isForegroundOrMono = name == "ic_launcher_foreground" || name == "ic_launcher_monochrome"
    let pixels = isForegroundOrMono ? size * 108 / 48 : size
    let ctx = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.interpolationQuality = .high
    let fullRect = CGRect(x: 0, y: 0, width: pixels, height: pixels)

    if name == "ic_launcher_monochrome" {
      ctx.clear(fullRect)
      let inset = CGFloat(pixels) * 0.20
      ctx.draw(monoSource, in: fullRect.insetBy(dx: inset, dy: inset))
    } else if name == "ic_launcher_round" {
      ctx.clear(fullRect)
      ctx.saveGState()
      ctx.addEllipse(in: fullRect)
      ctx.clip()
      ctx.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
      ctx.fill(fullRect)
      let inset = CGFloat(pixels) * 0.14
      ctx.draw(image, in: fullRect.insetBy(dx: inset, dy: inset))
      ctx.restoreGState()
    } else {
      ctx.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
      ctx.fill(fullRect)
      let inset = name == "ic_launcher_foreground" ? CGFloat(pixels) * 0.20 : 0
      ctx.draw(image, in: fullRect.insetBy(dx: inset, dy: inset))
    }

    let url = URL(fileURLWithPath: "android/app/src/main/res/mipmap-\(density)/\(name).png")
    let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
    precondition(CGImageDestinationFinalize(dest))
  }
}

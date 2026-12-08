import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// Re-encode the approved artwork; never generate or redraw the lettering.
let sourceURL = URL(fileURLWithPath: "assets/aircraft-time-icon.png")
let targetURL = URL(fileURLWithPath: "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")
guard let source = CGImageSourceCreateWithURL(sourceURL as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(source, 0, nil),
      let context = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8,
                              bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                              bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { fatalError("Cannot read approved icon") }
context.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
context.fill(CGRect(x: 0, y: 0, width: 1024, height: 1024))
context.interpolationQuality = .high
context.draw(image, in: CGRect(x: 0, y: 0, width: 1024, height: 1024))
guard let output = context.makeImage(),
      let destination = CGImageDestinationCreateWithURL(targetURL as CFURL, UTType.png.identifier as CFString, 1, nil) else { fatalError("Cannot encode icon") }
CGImageDestinationAddImage(destination, output, nil)
guard CGImageDestinationFinalize(destination),
      let check = CGImageSourceCreateWithURL(targetURL as CFURL, nil),
      let result = CGImageSourceCreateImageAtIndex(check, 0, nil) else { fatalError("Cannot verify icon") }
precondition(result.width == 1024 && result.height == 1024)
precondition([CGImageAlphaInfo.none, .noneSkipFirst, .noneSkipLast].contains(result.alphaInfo))

// iOS LaunchScreen Splash.imageset: plain page colour (light #F4F4F2 / dark #121214, index.html --page-bg).
// The web start screen then draws the logo in the middle and fills it while the app loads, so no logo here.
let splashSize = 2732
func plainSplash(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> CGImage {
  guard let ctx = CGContext(data: nil, width: splashSize, height: splashSize, bitsPerComponent: 8,
                            bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { fatalError("Cannot create splash context") }
  ctx.setFillColor(CGColor(red: r / 255.0, green: g / 255.0, blue: b / 255.0, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: splashSize, height: splashSize))
  guard let image = ctx.makeImage() else { fatalError("Cannot encode splash image") }
  return image
}
let lightSplash = plainSplash(244, 244, 242)
let darkSplash = plainSplash(18, 18, 20)
for scale in 1...3 {
  for (suffix, image) in [("", lightSplash), ("-dark", darkSplash)] {
    let name = "Default@\(scale)x~universal~anyany\(suffix).png"
    let url = URL(fileURLWithPath: "ios/App/App/Assets.xcassets/Splash.imageset/\(name)")
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else { fatalError("Cannot write \(name)") }
    CGImageDestinationAddImage(dest, image, nil)
    precondition(CGImageDestinationFinalize(dest))
  }
}
print("PASS: approved AIRCRAFT TIMER artwork, 1024x1024, no alpha + iOS LaunchScreen splash updated")

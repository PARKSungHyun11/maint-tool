// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "WatchCore",
    platforms: [.iOS(.v15), .watchOS(.v10), .macOS(.v13)],
    products: [.library(name: "WatchCore", targets: ["WatchCore"])],
    targets: [
        .target(name: "WatchCore"),
        .testTarget(name: "WatchCoreTests", dependencies: ["WatchCore"], resources: [.copy("Fixtures")]),
    ]
)

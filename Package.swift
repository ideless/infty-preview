// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "InftyPreview",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(name: "InftyPreview", resources: [.copy("Preview")]),
        .testTarget(name: "InftyPreviewTests", dependencies: ["InftyPreview"], path: "tests/swift"),
    ]
)

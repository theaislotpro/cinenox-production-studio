import AppKit
import Foundation
import Vision

struct VisionResult: Codable {
    let text: [String]
    let labels: [String]
    let faceCount: Int
}

guard CommandLine.arguments.count > 1 else {
    print("{\"text\":[],\"labels\":[],\"faceCount\":0}")
    exit(0)
}

let imagePath = CommandLine.arguments[1]
guard
    let image = NSImage(contentsOfFile: imagePath),
    let imageData = image.tiffRepresentation,
    let bitmap = NSBitmapImageRep(data: imageData),
    let cgImage = bitmap.cgImage
else {
    print("{\"text\":[],\"labels\":[],\"faceCount\":0}")
    exit(0)
}

let textRequest = VNRecognizeTextRequest()
textRequest.recognitionLevel = .accurate
textRequest.usesLanguageCorrection = true

let classificationRequest = VNClassifyImageRequest()
let faceRequest = VNDetectFaceRectanglesRequest()
let handler = VNImageRequestHandler(cgImage: cgImage)

do {
    try handler.perform([textRequest, classificationRequest, faceRequest])
    let text = (textRequest.results ?? [])
        .compactMap { $0.topCandidates(1).first?.string }
        .filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        .prefix(20)
    let labels = (classificationRequest.results ?? [])
        .filter { $0.confidence >= 0.12 }
        .map(\.identifier)
        .prefix(12)
    let payload = VisionResult(
        text: Array(text),
        labels: Array(labels),
        faceCount: faceRequest.results?.count ?? 0
    )
    let encoded = try JSONEncoder().encode(payload)
    print(String(data: encoded, encoding: .utf8) ?? "{\"text\":[],\"labels\":[],\"faceCount\":0}")
} catch {
    print("{\"text\":[],\"labels\":[],\"faceCount\":0}")
}

// usage: up in.png out.png   4x with Apple's on-device super resolution
import VideoToolbox
import CoreImage
import AppKit
let a = CommandLine.arguments
let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]))!
let W = Int(src.extent.width) & ~1, H = Int(src.extent.height) & ~1
let c = VTSuperResolutionScalerConfiguration(frameWidth: W, frameHeight: H, scaleFactor: 4, inputType: .image, usePrecomputedFlow: false, qualityPrioritization: .normal, revision: VTSuperResolutionScalerConfiguration.defaultRevision)!
print("status", c.configurationModelStatus.rawValue)
if c.configurationModelStatus != .ready {
  let sem = DispatchSemaphore(value: 0)
  c.downloadConfigurationModel { e in print("download", e as Any); sem.signal() }
  while sem.wait(timeout: .now() + 5) == .timedOut { print("…", c.configurationModelPercentageAvailable) }
}
print("formats", c.sourcePixelBufferAttributes, c.destinationPixelBufferAttributes)
func buf(_ at: [String: Any], _ w: Int, _ h: Int) -> CVPixelBuffer { var b: CVPixelBuffer?; let f = (at[kCVPixelBufferPixelFormatTypeKey as String] as? OSType) ?? (at[kCVPixelBufferPixelFormatTypeKey as String] as? [OSType])?.first ?? kCVPixelFormatType_64RGBAHalf; CVPixelBufferCreate(nil, w, h, f, [kCVPixelBufferIOSurfacePropertiesKey as String: [:], kCVPixelBufferMetalCompatibilityKey as String: true] as CFDictionary, &b); return b! }
let ctx = CIContext(options: [.workingColorSpace: CGColorSpace(name: CGColorSpace.sRGB)!]), cs = CGColorSpace(name: CGColorSpace.sRGB)!
let ib = buf(c.sourcePixelBufferAttributes, W, H), ob = buf(c.destinationPixelBufferAttributes, W * 4, H * 4)
ctx.render(src, to: ib, bounds: CGRect(x: 0, y: 0, width: W, height: H), colorSpace: cs)
let p = VTFrameProcessor(); try p.startSession(configuration: c)
let t0 = CMTime(value: 0, timescale: 30), f = VTFrameProcessorFrame(buffer: ib, presentationTimeStamp: t0)!, o = VTFrameProcessorFrame(buffer: ob, presentationTimeStamp: t0)!
let prm = VTSuperResolutionScalerParameters(sourceFrame: f, previousFrame: nil, previousOutputFrame: nil, opticalFlow: nil, submissionMode: .sequential, destinationFrame: o)!
let sem = DispatchSemaphore(value: 0); p.process(parameters: prm) { _, e in print("done", e as Any); sem.signal() }; sem.wait(); p.endSession()
CVBufferRemoveAllAttachments(ob)
let out = CIImage(cvPixelBuffer: ob, options: [.colorSpace: cs])
try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), format: .RGBA8, colorSpace: cs)

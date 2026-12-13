import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

func rgb(_ hex: UInt32) -> CGColor {
  CGColor(srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1)
}

/// 아이콘 좌표계(180×180)에서 토마토를 그린다.
func drawTomato(_ c: CGContext) {
  c.setFillColor(rgb(0xF2553C))
  c.fillEllipse(in: CGRect(x: 30, y: 46, width: 120, height: 108))
  // 체크
  c.setStrokeColor(rgb(0xFFFFFF)); c.setLineWidth(13); c.setLineCap(.round); c.setLineJoin(.round)
  c.move(to: CGPoint(x: 75, y: 105)); c.addLine(to: CGPoint(x: 86, y: 115)); c.addLine(to: CGPoint(x: 106, y: 94)); c.strokePath()
  // 꼭지
  c.setFillColor(rgb(0x3DAA5C))
  c.saveGState(); c.translateBy(x: 90, y: 50)
  for a in [-12.0, 12.0] {
    c.saveGState(); c.rotate(by: a * .pi / 180)
    c.fillEllipse(in: CGRect(x: (a < 0 ? -16 : 16) - 17, y: -7, width: 34, height: 14)); c.restoreGState()
  }
  c.fillEllipse(in: CGRect(x: -7, y: -7, width: 14, height: 26))
  c.addPath(CGPath(roundedRect: CGRect(x: -3.5, y: -18, width: 7, height: 18), cornerWidth: 3.5, cornerHeight: 3.5, transform: nil)); c.fillPath()
  c.restoreGState()
}

func render(_ path: String, px: Int, region: CGRect, background: Bool) {
  let c = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                    bitmapInfo: background ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue)!
  if background { c.setFillColor(rgb(0xFFFFFF)); c.fill(CGRect(x: 0, y: 0, width: px, height: px)) }
  c.translateBy(x: 0, y: CGFloat(px)); c.scaleBy(x: 1, y: -1)
  let s = CGFloat(px) / region.width
  c.scaleBy(x: s, y: s); c.translateBy(x: -region.minX, y: -region.minY)
  drawTomato(c)
  let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, c.makeImage()!, nil); CGImageDestinationFinalize(dest)
}

let out = CommandLine.arguments[1]
render("\(out)/AppIcon-1024.png", px: 1024, region: CGRect(x: 0, y: 0, width: 180, height: 180), background: true)
// 스플래시: 토마토만 투명 배경으로 (영역 18..162 → 144pt 정사각형)
let splash = CGRect(x: 18, y: 18, width: 144, height: 144)
render("\(out)/splash.png", px: 144, region: splash, background: false)
render("\(out)/splash@2x.png", px: 288, region: splash, background: false)
render("\(out)/splash@3x.png", px: 432, region: splash, background: false)

import ActivityKit
import Foundation

/// 뽀모도로 Live Activity(잠금화면, 다이내믹 아일랜드)에 넘기는 데이터.
struct PomodoroAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// "focus" | "break"
    var phase: String
    var taskTitle: String
    var startAt: Date
    var endAt: Date
  }
}

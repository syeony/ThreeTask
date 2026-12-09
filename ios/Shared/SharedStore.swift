import Foundation

/// 앱과 위젯이 함께 쓰는 할 일 데이터.
/// 두 프로세스가 같은 App Group의 UserDefaults를 읽고 쓰기 때문에, 위젯에서 체크한 것이 앱에도 그대로 보인다.
struct DayTask: Codable, Hashable, Identifiable {
  var id: String
  var title: String
  var done: Bool
}

struct DayTasks: Codable, Hashable {
  /// 'yyyy-MM-dd' (기기 시간대 기준)
  var day: String
  var tasks: [DayTask]
}

enum SharedStore {
  static let appGroup = "group.com.syeony.threetask"
  /// 최대 할 일 개수. 잠금화면 위젯은 이 중 3개, 홈/오늘 보기 위젯은 전부 보여준다.
  static let taskCount = 5
  private static let tasksKey = "dayTasks.v1"

  static var defaults: UserDefaults {
    UserDefaults(suiteName: appGroup) ?? .standard
  }

  static func dayKey(_ date: Date = Date()) -> String {
    let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  static func nextMidnight(after date: Date = Date()) -> Date {
    Calendar.current.nextDate(
      after: date, matching: DateComponents(hour: 0, minute: 0), matchingPolicy: .nextTime
    ) ?? date.addingTimeInterval(86_400)
  }

  /// 날짜가 바뀌었으면 제목은 두고 체크만 풀어서 돌려준다.
  static func load(now: Date = Date()) -> DayTasks {
    let today = dayKey(now)
    var value = DayTasks(day: today, tasks: [])
    if let data = defaults.data(forKey: tasksKey),
       let decoded = try? JSONDecoder().decode(DayTasks.self, from: data) {
      value = decoded
    }
    value.tasks = normalized(value.tasks)
    if value.day != today {
      value = rolledOver(value, to: today)
      save(value)
    }
    return value
  }

  static func save(_ value: DayTasks) {
    var v = value
    v.tasks = normalized(v.tasks)
    if let data = try? JSONEncoder().encode(v) {
      defaults.set(data, forKey: tasksKey)
    }
  }

  static func toggle(id: String) {
    var value = load()
    if let i = value.tasks.firstIndex(where: { $0.id == id }), !value.tasks[i].title.isEmpty {
      value.tasks[i].done.toggle()
      save(value)
    }
  }

  static func rolledOver(_ value: DayTasks, to day: String) -> DayTasks {
    DayTasks(day: day, tasks: value.tasks.map { DayTask(id: $0.id, title: $0.title, done: false) })
  }

  private static func normalized(_ tasks: [DayTask]) -> [DayTask] {
    (0..<taskCount).map { i in
      let id = "t\(i)"
      let t = tasks.first(where: { $0.id == id })
      return DayTask(id: id, title: t?.title ?? "", done: t?.done ?? false)
    }
  }
}

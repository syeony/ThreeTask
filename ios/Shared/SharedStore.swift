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
  /// 최대 할 일 개수. 잠금화면 위젯은 1~3번째와 4~6번째를 따로 보여주고, 홈 화면 위젯은 전부 보여준다.
  static let taskCount = 6
  static let tasksKey = "dayTasks.v1"
  /// 오늘이 아닌 날짜(지난 기록, 미리 적어 둔 계획)의 할 일. ['yyyy-MM-dd': DayTasks]
  static let historyKey = "dayHistory.v1"
  /// [잔디심기]를 누른 날짜 목록
  static let plantedKey = "plantedDays.v1"
  /// 할 일 6개(인앱 구매)를 샀는지. 앱이 StoreKit에서 확인해 적어 두고, 위젯은 이 값만 읽는다.
  static let proKey = "purchase.sixTasks"
  /// 사지 않았을 때 쓸 수 있는 할 일 개수
  static let freeTaskCount = 3

  static var isPro: Bool { defaults.bool(forKey: proKey) }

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

  /// 날짜가 바뀌었으면 지난 날은 기록으로 옮기고, 오늘은 미리 적어 둔 계획이나 빈 목록으로 시작한다.
  /// 지난 날 할 일은 했든 안 했든 다음 날로 넘어가지 않는다.
  static func load(now: Date = Date()) -> DayTasks {
    let today = dayKey(now)
    var value = DayTasks(day: today, tasks: [])
    if let data = defaults.data(forKey: tasksKey),
       let decoded = try? JSONDecoder().decode(DayTasks.self, from: data) {
      value = decoded
    }
    value.tasks = normalized(value.tasks)
    if value.day != today {
      // 지난 날은 기록으로 옮기고, 오늘 미리 적어 둔 계획이 있으면 그걸 쓴다.
      var history = loadHistory()
      if !isEmpty(value) { history[value.day] = value }
      if let planned = history.removeValue(forKey: today) {
        value = DayTasks(day: today, tasks: normalized(planned.tasks))
      } else {
        value = DayTasks(day: today, tasks: normalized([]))
      }
      saveHistory(history)
      save(value)
    }
    return value
  }

  // MARK: 날짜별 기록

  static func loadHistory() -> [String: DayTasks] {
    guard let data = defaults.data(forKey: historyKey),
          let decoded = try? JSONDecoder().decode([String: DayTasks].self, from: data)
    else { return [:] }
    return decoded
  }

  private static func saveHistory(_ value: [String: DayTasks]) {
    if let data = try? JSONEncoder().encode(value) {
      defaults.set(data, forKey: historyKey)
    }
  }

  /// 오늘이면 위젯과 같이 쓰는 기록을, 아니면 날짜별 기록을 돌려준다.
  static func loadDay(_ day: String) -> DayTasks {
    let today = load()
    if day == today.day { return today }
    let tasks = loadHistory()[day]?.tasks ?? []
    return DayTasks(day: day, tasks: normalized(tasks))
  }

  /// 오늘 것을 저장했으면 true (위젯을 새로 그려야 한다).
  @discardableResult
  static func saveDay(_ value: DayTasks) -> Bool {
    if value.day == load().day {
      save(value)
      return true
    }
    var history = loadHistory()
    var v = value
    v.tasks = normalized(v.tasks)
    if isEmpty(v) { history.removeValue(forKey: v.day) } else { history[v.day] = v }
    saveHistory(history)
    return false
  }

  /// 모든 날짜의 기록(오늘 포함)
  static func allDays() -> [String: DayTasks] {
    var all = loadHistory()
    let today = load()
    all[today.day] = today
    return all
  }

  static var plantedDays: [String] {
    defaults.stringArray(forKey: plantedKey) ?? []
  }

  static func setPlanted(_ day: String, _ planted: Bool) {
    var days = Set(plantedDays)
    if planted { days.insert(day) } else { days.remove(day) }
    defaults.set(days.sorted(), forKey: plantedKey)
  }

  private static func isEmpty(_ value: DayTasks) -> Bool {
    value.tasks.allSatisfy { $0.title.trimmingCharacters(in: .whitespaces).isEmpty }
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

  /// 아직 오지 않은 날을 열었을 때 보일 목록: 미리 적어 둔 계획이 있으면 그것, 없으면 빈 목록.
  static func planned(for day: String) -> DayTasks {
    DayTasks(day: day, tasks: normalized(loadHistory()[day]?.tasks ?? []))
  }

  private static func normalized(_ tasks: [DayTask]) -> [DayTask] {
    (0..<taskCount).map { i in
      let id = "t\(i)"
      let t = tasks.first(where: { $0.id == id })
      return DayTask(id: id, title: t?.title ?? "", done: t?.done ?? false)
    }
  }
}

import AppIntents
import SwiftUI
import WidgetKit

let threeTaskAccent = Color(red: 1.0, green: 0.478, blue: 0.271)  // #FF7A45

struct TasksEntry: TimelineEntry {
  let date: Date
  let value: DayTasks
  /// 할 일 6개를 샀는지. 안 샀으면 1~3번째만 보여주고, 4~6 위젯은 잠근다.
  var pro = true
}

struct TasksProvider: TimelineProvider {
  func placeholder(in context: Context) -> TasksEntry {
    TasksEntry(
      date: Date(),
      value: DayTasks(
        day: SharedStore.dayKey(),
        tasks: [
          DayTask(id: "t0", title: "빨래하기", done: true),
          DayTask(id: "t1", title: "코테 1문제 풀기", done: false),
          DayTask(id: "t2", title: "서류 1개 작성하기", done: false),
          DayTask(id: "t3", title: "운동 30분", done: false),
          DayTask(id: "t4", title: "책 20쪽 읽기", done: false),
          DayTask(id: "t5", title: "일기 쓰기", done: false),
        ]))
  }

  func getSnapshot(in context: Context, completion: @escaping (TasksEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : TasksEntry(date: Date(), value: SharedStore.load(), pro: SharedStore.isPro))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TasksEntry>) -> Void) {
    let now = Date()
    let value = SharedStore.load(now: now)
    // 자정이 되면 앱을 열지 않아도 다음 날 목록(미리 적어 둔 계획이나 빈 목록)으로 바뀌도록 다음 항목을 예약한다.
    let midnight = SharedStore.nextMidnight(after: now)
    let tomorrow = SharedStore.planned(for: SharedStore.dayKey(midnight))
    let pro = SharedStore.isPro
    completion(
      Timeline(
        entries: [
          TasksEntry(date: now, value: value, pro: pro), TasksEntry(date: midnight, value: tomorrow, pro: pro),
        ],
        policy: .after(midnight)))
  }
}

struct ThreeTaskWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: TasksEntry
  /// 잠금화면에서 보여줄 칸 번호(0부터). 1~3번째는 0..<3, 4~6번째는 3..<6.
  var lockSlots: Range<Int> = 0..<3

  /// 쓸 수 있는 칸의 할 일 (안 샀으면 1~3번째만)
  private var tasks: [DayTask] {
    entry.value.tasks.prefix(entry.pro ? SharedStore.taskCount : SharedStore.freeTaskCount)
      .filter { !$0.title.isEmpty }
  }
  /// 4~6 위젯인데 아직 사지 않았으면 잠근다.
  private var locked: Bool { lockSlots.lowerBound >= SharedStore.freeTaskCount && !entry.pro }
  private var doneCount: Int { tasks.filter(\.done).count }

  /// 위젯 크기별로 보여줄 개수. 공간이 모자라면 안 한 일을 먼저 보여준다.
  private var visibleTasks: [DayTask] {
    let limit: Int
    switch family {
    case .accessoryRectangular, .systemSmall: limit = 3
    default: limit = SharedStore.taskCount
    }
    guard tasks.count > limit else { return tasks }
    let ordered = tasks.filter { !$0.done } + tasks.filter(\.done)
    let picked = Set(ordered.prefix(limit).map(\.id))
    return tasks.filter { picked.contains($0.id) }
  }

  /// 잠금화면용: 정해진 칸의 할 일만, 순서 그대로. 체크해도 자리를 옮기거나 사라지지 않는다.
  private var lockTasks: [DayTask] {
    let ids = Set(lockSlots.map { "t\($0)" })
    return entry.value.tasks.filter { ids.contains($0.id) && !$0.title.isEmpty }
  }

  var body: some View {
    Group {
      if family == .accessoryRectangular {
        lockScreen
      } else {
        homeScreen
      }
    }
    .containerBackground(for: .widget) {
      if family == .accessoryRectangular { Color.clear } else { Color(.systemBackground) }
    }
  }

  // MARK: 홈 화면 (소형/중형)

  @ViewBuilder private var homeScreen: some View {
    if tasks.isEmpty {
      VStack(spacing: 6) {
        Image(systemName: "checklist").font(.title2).foregroundStyle(threeTaskAccent)
        Text("오늘 할 일").font(.headline)
        Text("탭해서 오늘 할 일을 정해요").font(.caption).foregroundStyle(.secondary)
      }
    } else {
      // 소형은 촘촘하게, 중형에 4개 이상이면 두 줄(1~3 | 4~6)로 나눠 그린다.
      let small = family == .systemSmall
      let large = family == .systemLarge
      let twoColumns = family == .systemMedium && visibleTasks.count > 3
      VStack(alignment: .leading, spacing: large ? 14 : (small ? 4 : 8)) {
        HStack {
          Text(doneCount == tasks.count ? "오늘 끝! 🎉" : "오늘 할 일")
            .font(.caption.bold())
            .foregroundStyle(threeTaskAccent)
          Spacer()
          Text("\(doneCount)/\(tasks.count)").font(.caption).foregroundStyle(.secondary)
        }
        if twoColumns {
          HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
              ForEach(Array(visibleTasks.prefix(3))) { homeRow($0, large: false, small: false) }
            }
            VStack(alignment: .leading, spacing: 8) {
              ForEach(Array(visibleTasks.dropFirst(3))) { homeRow($0, large: false, small: false) }
            }
          }
        } else {
          ForEach(visibleTasks) { homeRow($0, large: large, small: small) }
        }
        Spacer(minLength: 0)
      }
    }
  }

  private func homeRow(_ task: DayTask, large: Bool, small: Bool) -> some View {
    Button(intent: ToggleTaskIntent(taskID: task.id)) {
      HStack(spacing: 8) {
        Image(systemName: task.done ? "checkmark.circle.fill" : "circle")
          .font(.system(size: large ? 22 : (small ? 17 : 19)))
          .foregroundStyle(task.done ? threeTaskAccent : Color.gray.opacity(0.6))
        Text(task.title)
          .font(large ? .body.weight(.medium) : (small ? .footnote.weight(.medium) : .subheadline.weight(.medium)))
          .lineLimit(1)
          .strikethrough(task.done)
          .foregroundStyle(task.done ? .tertiary : .primary)
        Spacer(minLength: 0)
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  // MARK: 잠금화면 (시계 아래 직사각형)

  @ViewBuilder private var lockScreen: some View {
    if locked {
      // 누르면 앱이 열리고 결제 화면이 뜬다 (threetask://pro).
      VStack(alignment: .leading, spacing: 1) {
        HStack(spacing: 4) {
          Image(systemName: "lock.fill").font(.system(size: 13))
          Text("할 일 4~6").font(.headline)
        }
        Text("탭해서 할 일 6개 열기").font(.caption)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .widgetURL(URL(string: "threetask://pro"))
    } else if lockTasks.isEmpty {
      VStack(alignment: .leading) {
        if lockSlots.lowerBound == 0 {
          Text("오늘 할 일").font(.headline)
          Text("탭해서 할 일 정하기").font(.caption)
        } else {
          Text("할 일 \(lockSlots.lowerBound + 1)~\(lockSlots.upperBound)").font(.headline)
          Text("\(lockSlots.lowerBound + 1)번째 할 일부터 여기에 보여요").font(.caption)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    } else {
      VStack(alignment: .leading, spacing: 1) {
        ForEach(lockTasks) { task in
          Button(intent: ToggleTaskIntent(taskID: task.id)) {
            HStack(spacing: 4) {
              Image(systemName: task.done ? "checkmark.circle.fill" : "circle").font(.system(size: 13))
              Text(task.title)
                .font(.system(size: 14, weight: task.done ? .regular : .semibold))
                .lineLimit(1)
                .strikethrough(task.done)
                .foregroundStyle(task.done ? .secondary : .primary)
              Spacer(minLength: 0)
            }
          }
          .buttonStyle(.plain)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

struct ThreeTaskWidget: Widget {
  let kind = "ThreeTaskWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: TasksProvider()) { entry in
      ThreeTaskWidgetView(entry: entry)
    }
    .configurationDisplayName("오늘 할 일")
    .description("위젯에서 바로 체크해요. 잠금화면에서는 1~3번째 할 일을 보여줘요.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
  }
}

/// 잠금화면 전용: 4~6번째 할 일. "오늘 할 일" 위젯 옆에 두면 6개를 모두 볼 수 있다.
struct ThreeTaskMoreWidget: Widget {
  let kind = "ThreeTaskMoreWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: TasksProvider()) { entry in
      ThreeTaskWidgetView(entry: entry, lockSlots: 3..<6)
    }
    .configurationDisplayName("오늘 할 일 4~6")
    .description("4~6번째 할 일을 보여줘요. 1~3번째 위젯 옆에 두세요.")
    .supportedFamilies([.accessoryRectangular])
  }
}

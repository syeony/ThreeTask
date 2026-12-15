import AppIntents
import SwiftUI
import WidgetKit

let threeTaskAccent = Color(red: 1.0, green: 0.478, blue: 0.271)  // #FF7A45

struct TasksEntry: TimelineEntry {
  let date: Date
  let value: DayTasks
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
        ]))
  }

  func getSnapshot(in context: Context, completion: @escaping (TasksEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : TasksEntry(date: Date(), value: SharedStore.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TasksEntry>) -> Void) {
    let now = Date()
    let value = SharedStore.load(now: now)
    // 자정이 되면 앱을 열지 않아도 다음 날 목록(미리 적어 둔 계획이나 빈 목록)으로 바뀌도록 다음 항목을 예약한다.
    let midnight = SharedStore.nextMidnight(after: now)
    let tomorrow = SharedStore.planned(for: SharedStore.dayKey(midnight))
    completion(
      Timeline(
        entries: [TasksEntry(date: now, value: value), TasksEntry(date: midnight, value: tomorrow)],
        policy: .after(midnight)))
  }
}

struct ThreeTaskWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: TasksEntry

  private var tasks: [DayTask] { entry.value.tasks.filter { !$0.title.isEmpty } }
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
        Text("퇴근 후 3가지").font(.headline)
        Text("탭해서 오늘 할 일을 정해요").font(.caption).foregroundStyle(.secondary)
      }
    } else {
      // 소형이거나, 중형에 4~5개를 넣을 때는 촘촘하게 그린다.
      let small = family == .systemSmall || (family == .systemMedium && visibleTasks.count > 3)
      let large = family == .systemLarge
      VStack(alignment: .leading, spacing: large ? 14 : (small ? 4 : 8)) {
        HStack {
          Text(doneCount == tasks.count ? "오늘 끝! 🎉" : "퇴근 후 3가지")
            .font(.caption.bold())
            .foregroundStyle(threeTaskAccent)
          Spacer()
          Text("\(doneCount)/\(tasks.count)").font(.caption).foregroundStyle(.secondary)
        }
        ForEach(visibleTasks) { task in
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
        Spacer(minLength: 0)
      }
    }
  }

  // MARK: 잠금화면 (시계 아래 직사각형)

  @ViewBuilder private var lockScreen: some View {
    if tasks.isEmpty {
      VStack(alignment: .leading) {
        Text("퇴근 후 3가지").font(.headline)
        Text("탭해서 할 일 정하기").font(.caption)
      }
    } else {
      VStack(alignment: .leading, spacing: 1) {
        ForEach(visibleTasks) { task in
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
    .configurationDisplayName("퇴근 후 3가지")
    .description("오늘 할 일 3가지를 위젯에서 바로 체크해요.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
  }
}

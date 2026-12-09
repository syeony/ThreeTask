import ActivityKit
import SwiftUI
import WidgetKit

struct PomodoroLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: PomodoroAttributes.self) { context in
      PomodoroBanner(state: context.state)
        .padding(16)
        .activityBackgroundTint(Color.black.opacity(0.75))
        .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      let s = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Label(title(s), systemImage: "timer")
            .font(.headline)
            .foregroundStyle(color(s))
        }
        DynamicIslandExpandedRegion(.trailing) {
          countdown(s).font(.title2.weight(.semibold)).frame(maxWidth: 90)
        }
        DynamicIslandExpandedRegion(.bottom) {
          if !s.taskTitle.isEmpty {
            Text(s.taskTitle).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
          }
        }
      } compactLeading: {
        Image(systemName: "timer").foregroundStyle(color(s))
      } compactTrailing: {
        countdown(s).frame(maxWidth: 48)
      } minimal: {
        Image(systemName: "timer").foregroundStyle(color(s))
      }
    }
  }
}

private struct PomodoroBanner: View {
  let state: PomodoroAttributes.ContentState

  var body: some View {
    HStack(spacing: 12) {
      Image(systemName: state.phase == "focus" ? "flame.fill" : "cup.and.saucer.fill")
        .font(.title)
        .foregroundStyle(color(state))
      VStack(alignment: .leading, spacing: 2) {
        Text(title(state)).font(.headline).foregroundStyle(.white)
        if !state.taskTitle.isEmpty {
          Text(state.taskTitle).font(.caption).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
        }
      }
      Spacer()
      countdown(state).font(.system(size: 34, weight: .semibold, design: .rounded)).frame(maxWidth: 120)
    }
  }
}

private func title(_ s: PomodoroAttributes.ContentState) -> String {
  s.phase == "focus" ? "집중 중" : "쉬는 중"
}

private func color(_ s: PomodoroAttributes.ContentState) -> Color {
  s.phase == "focus" ? threeTaskAccent : .green
}

private func countdown(_ s: PomodoroAttributes.ContentState) -> some View {
  Text(timerInterval: s.startAt...max(s.startAt, s.endAt), countsDown: true)
    .monospacedDigit()
    .multilineTextAlignment(.trailing)
    .foregroundStyle(color(s))
}

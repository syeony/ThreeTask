import SwiftUI
import WidgetKit

@main
struct ThreeTaskWidgetBundle: WidgetBundle {
  var body: some Widget {
    ThreeTaskWidget()
    ThreeTaskMoreWidget()
    PomodoroLiveActivity()
  }
}

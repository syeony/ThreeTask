import AppIntents
import WidgetKit

/// 위젯의 체크박스 버튼이 실행하는 인텐트.
/// 위젯 익스텐션 안에서 실행되므로 앱이 열리지 않는다. 끝나면 WidgetKit이 위젯을 다시 그린다.
struct ToggleTaskIntent: AppIntent {
  static var title: LocalizedStringResource = "할 일 체크"
  static var isDiscoverable: Bool = false

  @Parameter(title: "Task ID")
  var taskID: String

  init() {}

  init(taskID: String) {
    self.taskID = taskID
  }

  func perform() async throws -> some IntentResult {
    SharedStore.toggle(id: taskID)
    return .result()
  }
}

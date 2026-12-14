import ActivityKit
import Foundation
import React
import UIKit
import UserNotifications
import WidgetKit

/// React Native ↔ iOS 브릿지.
/// - 할 일: App Group 저장소(SharedStore)를 읽고 쓰고, 위젯을 새로 그린다.
/// - 뽀모도로: 끝나는 시각을 저장하고, 로컬 알림과 Live Activity를 띄운다.
@objc(ThreeTaskBridge)
class ThreeTaskBridge: NSObject {
  private static let sessionKey = "pomodoroSession.v1"
  private static let notificationID = "threetask.pomodoro.end"

  @objc static func requiresMainQueueSetup() -> Bool { false }

  // MARK: 할 일

  @objc func getTasks(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(Self.toJSONObject(SharedStore.load()))
  }

  @objc func saveTasks(
    _ value: NSDictionary, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    guard let data = try? JSONSerialization.data(withJSONObject: value),
          let decoded = try? JSONDecoder().decode(DayTasks.self, from: data)
    else {
      reject("invalid_tasks", "할 일 데이터 형식이 올바르지 않아요", nil)
      return
    }
    SharedStore.save(decoded)
    WidgetCenter.shared.reloadAllTimelines()
    resolve(nil)
  }

  // MARK: 날짜별 할 일, 잔디

  @objc func getDay(
    _ day: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    resolve(Self.toJSONObject(SharedStore.loadDay(day)))
  }

  @objc func saveDay(
    _ value: NSDictionary, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    guard let data = try? JSONSerialization.data(withJSONObject: value),
          let decoded = try? JSONDecoder().decode(DayTasks.self, from: data)
    else {
      reject("invalid_tasks", "할 일 데이터 형식이 올바르지 않아요", nil)
      return
    }
    if SharedStore.saveDay(decoded) {
      WidgetCenter.shared.reloadAllTimelines()
    }
    resolve(nil)
  }

  @objc func getHistory(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve([
      "days": Self.toJSONObject(SharedStore.allDays()) ?? [:],
      "planted": SharedStore.plantedDays,
    ])
  }

  @objc func setPlanted(
    _ day: String, planted: Bool,
    resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    SharedStore.setPlanted(day, planted)
    resolve(nil)
  }

  /// 짧은 햅틱. kind: "success"(성공 진동) | "light"(가벼운 톡)
  @objc func haptic(_ kind: String) {
    DispatchQueue.main.async {
      if kind == "success" {
        UINotificationFeedbackGenerator().notificationOccurred(.success)
      } else {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
      }
    }
  }

  // MARK: 설정 (타이머 디자인 등, 문자열 값)

  @objc func getSetting(
    _ key: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    resolve(SharedStore.defaults.string(forKey: "setting.\(key)"))
  }

  @objc func setSetting(
    _ key: String, value: String,
    resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock
  ) {
    SharedStore.defaults.set(value, forKey: "setting.\(key)")
    resolve(nil)
  }

  // MARK: 뽀모도로

  @objc func getPomodoro(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(SharedStore.defaults.dictionary(forKey: Self.sessionKey))
  }

  @objc func startPomodoro(
    _ phase: String, taskTitle: String, durationSeconds: Double,
    resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    endEverything()

    let startAt = Date()
    let endAt = startAt.addingTimeInterval(durationSeconds)
    let session: [String: Any] = [
      "phase": phase,
      "taskTitle": taskTitle,
      "startAt": startAt.timeIntervalSince1970 * 1000,
      "endAt": endAt.timeIntervalSince1970 * 1000,
    ]
    SharedStore.defaults.set(session, forKey: Self.sessionKey)

    scheduleNotification(phase: phase, at: endAt)

    if ActivityAuthorizationInfo().areActivitiesEnabled {
      let state = PomodoroAttributes.ContentState(
        phase: phase, taskTitle: taskTitle, startAt: startAt, endAt: endAt)
      _ = try? Activity.request(
        attributes: PomodoroAttributes(),
        content: ActivityContent(state: state, staleDate: endAt),
        pushType: nil)
    }

    resolve(session)
  }

  @objc func stopPomodoro(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    endEverything()
    resolve(nil)
  }

  // MARK: 내부

  private func endEverything() {
    SharedStore.defaults.removeObject(forKey: Self.sessionKey)
    UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.notificationID])
    Task {
      for activity in Activity<PomodoroAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }
  }

  private func scheduleNotification(phase: String, at date: Date) {
    let center = UNUserNotificationCenter.current()
    center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
      guard granted else { return }
      let content = UNMutableNotificationContent()
      content.title = "집중 끝! 🎉"
      content.body = "잠깐 쉬었다가 다시 집중해 봐요."
      content.sound = .default
      let interval = max(1, date.timeIntervalSinceNow)
      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
      center.add(UNNotificationRequest(identifier: Self.notificationID, content: content, trigger: trigger))
    }
  }

  private static func toJSONObject<T: Encodable>(_ value: T) -> Any? {
    guard let data = try? JSONEncoder().encode(value) else { return nil }
    return try? JSONSerialization.jsonObject(with: data)
  }
}

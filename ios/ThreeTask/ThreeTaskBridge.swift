import ActivityKit
import AlarmKit
import SwiftUI
import Foundation
import React
import StoreKit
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
    CloudSync.push()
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
    CloudSync.push()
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
    CloudSync.push()
    resolve(nil)
  }

  /// iCloud에서 기록을 가져온다. 폰에 기록이 하나도 없을 때(새로 설치, 새 폰)만 덮어쓴다.
  /// 복원했으면 true. 아니면 지금 폰의 기록을 iCloud에 올려 둔다.
  @objc func syncFromCloud(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    CloudSync.start()
    let restored = CloudSync.restoreIfNeeded()
    if !restored { CloudSync.push() }
    resolve(restored)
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
    if CloudSync.keys.contains("setting.\(key)") { CloudSync.push() }
    resolve(nil)
  }

  // MARK: 인앱 구매 (할 일 6개), 리뷰 요청

  /// { pro: 샀는지, price: 앱스토어 가격 문자열 또는 null }
  @objc func getPro(
    _ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Purchases.startListening()
    Task {
      let owned = await Purchases.refresh()
      let product = try? await Product.products(for: [Purchases.productID]).first
      resolve(["pro": owned, "price": product?.displayPrice ?? NSNull()])
    }
  }

  /// 결제 창을 띄운다. "purchased" | "cancelled" | "pending"
  @objc func purchasePro(
    _ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task {
      do {
        guard let product = try await Product.products(for: [Purchases.productID]).first else {
          reject("no_product", "상품 정보를 불러오지 못했어요", nil)
          return
        }
        switch try await product.purchase() {
        case .success(.verified(let transaction)):
          await transaction.finish()
          Purchases.set(true)
          resolve("purchased")
        case .success(.unverified):
          reject("unverified", "결제를 확인하지 못했어요", nil)
        case .pending:
          resolve("pending")
        case .userCancelled:
          resolve("cancelled")
        @unknown default:
          resolve("cancelled")
        }
      } catch {
        reject("purchase_failed", error.localizedDescription, error)
      }
    }
  }

  /// 구매 복원. 샀던 기록이 있으면 true
  @objc func restorePro(
    _ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task {
      try? await AppStore.sync()
      resolve(await Purchases.refresh())
    }
  }

  /// 앱스토어 별점 창을 부탁한다. 실제로 뜰지는 iOS가 정한다 (1년에 최대 3번).
  @objc func requestReview() {
    DispatchQueue.main.async {
      guard
        let scene = UIApplication.shared.connectedScenes
          .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene
      else { return }
      if #available(iOS 16.0, *) {
        AppStore.requestReview(in: scene)
      } else {
        SKStoreReviewController.requestReview(in: scene)
      }
    }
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

    // iOS 26+: 시계 앱 알람처럼 무음 모드에서도 울리는 알람. 권한이 없거나 이전 iOS면 소리 나는 알림.
    let endMs = endAt.timeIntervalSince1970 * 1000
    Task {
      if let alarmID = await PomodoroAlarm.schedule(at: endAt) {
        // 알람을 거는 사이에 그만하기/잠시 정지를 눌렀으면 바로 취소한다.
        let current = SharedStore.defaults.dictionary(forKey: Self.sessionKey)?["endAt"] as? Double
        if current != endMs { PomodoroAlarm.cancel(alarmID) }
      } else {
        self.scheduleNotification(phase: phase, at: endAt)
      }
    }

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
    PomodoroAlarm.cancelAll()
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

/// 할 일 6개 인앱 구매 (한 번 사면 계속 쓰는 비소모성 상품).
/// 산 기록은 StoreKit이 들고 있고, 앱은 확인한 결과를 App Group에 적어 위젯이 읽게 한다.
enum Purchases {
  static let productID = "com.syeony.threetask.sixtasks"
  private static var listener: Task<Void, Never>?

  /// 다른 기기에서 산 것, 환불, 나중에 승인된 결제(자녀 구매 요청 등)를 받는다.
  static func startListening() {
    guard listener == nil else { return }
    listener = Task.detached {
      for await update in Transaction.updates {
        if case .verified(let transaction) = update { await transaction.finish() }
        await refresh()
      }
    }
  }

  @discardableResult
  static func refresh() async -> Bool {
    var owned = false
    for await result in Transaction.currentEntitlements {
      if case .verified(let t) = result, t.productID == productID, t.revocationDate == nil { owned = true }
    }
    set(owned)
    return owned
  }

  static func set(_ owned: Bool) {
    guard SharedStore.isPro != owned else { return }
    SharedStore.defaults.set(owned, forKey: SharedStore.proKey)
    WidgetCenter.shared.reloadAllTimelines()
  }
}

/// iCloud 키-값 저장소(NSUbiquitousKeyValueStore)로 기록을 백업한다.
/// - 데이터는 사용자 본인의 iCloud 계정에 저장되고, 앱을 지웠다 깔거나 폰을 바꿔도 남는다.
/// - 폰(App Group)이 원본이다. iCloud는 폰에 기록이 하나도 없을 때만 복원용으로 쓴다.
/// - 앱 하나당 1MB까지라, 할 일·잔디 몇 년치는 충분히 들어간다.
enum CloudSync {
  static let keys = [
    SharedStore.tasksKey, SharedStore.historyKey, SharedStore.plantedKey,
    "setting.themeColor", "setting.timerStyle", "setting.darkMode",
  ]
  private static var store: NSUbiquitousKeyValueStore { .default }
  private static var started = false

  /// 다른 기기나 첫 동기화로 iCloud 값이 늦게 내려오면 그때 복원한다.
  static func start() {
    guard !started else { return }
    started = true
    NotificationCenter.default.addObserver(
      forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store, queue: .main
    ) { _ in restoreIfNeeded() }
    store.synchronize()
  }

  /// 폰에 할 일·잔디 기록이 하나도 없는지
  static var localIsEmpty: Bool {
    SharedStore.plantedDays.isEmpty
      && SharedStore.allDays().values.allSatisfy { day in
        day.tasks.allSatisfy { $0.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
      }
  }

  private static var cloudHasData: Bool {
    store.object(forKey: SharedStore.historyKey) != nil
      || store.object(forKey: SharedStore.plantedKey) != nil
      || store.object(forKey: SharedStore.tasksKey) != nil
  }

  /// 폰의 기록을 iCloud에 올린다. 빈 폰이 iCloud 백업을 덮어쓰지 않게, 기록이 있을 때만 올린다.
  static func push() {
    guard !localIsEmpty else { return }
    let local = SharedStore.defaults
    for key in keys {
      if let value = local.object(forKey: key) { store.set(value, forKey: key) }
    }
    store.synchronize()
  }

  @discardableResult
  static func restoreIfNeeded() -> Bool {
    guard localIsEmpty, cloudHasData else { return false }
    let local = SharedStore.defaults
    for key in keys {
      if let value = store.object(forKey: key) { local.set(value, forKey: key) }
    }
    WidgetCenter.shared.reloadAllTimelines()
    return true
  }
}

@available(iOS 26.0, *)
struct PomodoroAlarmMetadata: AlarmMetadata {}

/// 뽀모도로가 끝나는 시각에 울리는 시스템 알람 (AlarmKit, iOS 26+).
/// 시계 앱 알람처럼 전체 화면/잠금 화면에 뜨고, 무음 모드나 집중 모드에서도 소리가 난다.
enum PomodoroAlarm {
  private static let tomato = Color(red: 242 / 255, green: 85 / 255, blue: 60 / 255)

  /// 알람을 건다. 성공하면 알람 ID, iOS 26 미만이거나 권한이 없으면 nil.
  static func schedule(at date: Date) async -> UUID? {
    guard #available(iOS 26.0, *) else { return nil }
    let manager = AlarmManager.shared
    var state = manager.authorizationState
    if state == .notDetermined {
      state = (try? await manager.requestAuthorization()) ?? .denied
    }
    guard state == .authorized else { return nil }

    let title: LocalizedStringResource = "집중 끝! 🎉"
    let alert: AlarmPresentation.Alert
    if #available(iOS 26.1, *) {
      alert = AlarmPresentation.Alert(title: title)
    } else {
      alert = AlarmPresentation.Alert(
        title: title, stopButton: AlarmButton(text: "끄기", textColor: .white, systemImageName: "stop.circle"))
    }
    let attributes = AlarmAttributes<PomodoroAlarmMetadata>(
      presentation: AlarmPresentation(alert: alert), tintColor: tomato)
    let id = UUID()
    do {
      _ = try await manager.schedule(id: id, configuration: .alarm(schedule: .fixed(date), attributes: attributes))
      return id
    } catch {
      return nil
    }
  }

  static func cancel(_ id: UUID) {
    guard #available(iOS 26.0, *) else { return }
    try? AlarmManager.shared.cancel(id: id)
  }

  /// 이 앱이 건 알람을 모두 끈다 (그만하기, 잠시 정지, 새로 시작할 때).
  static func cancelAll() {
    guard #available(iOS 26.0, *) else { return }
    for alarm in (try? AlarmManager.shared.alarms) ?? [] {
      try? AlarmManager.shared.cancel(id: alarm.id)
    }
  }
}

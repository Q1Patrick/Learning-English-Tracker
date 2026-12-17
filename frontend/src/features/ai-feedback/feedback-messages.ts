import type { ApiError } from '../../shared/api/errors'
import type { FeedbackStatus } from './api'

export const feedbackStatusLabels: Record<FeedbackStatus, string> = {
  pending: 'Đang xử lý',
  completed: 'Đã có phản hồi',
  failed: 'Xử lý thất bại',
}

const providerErrors: Readonly<Record<string, string>> = {
  ai_not_configured: 'Phản hồi AI chưa được cấu hình trên máy chủ.',
  ai_configuration_error: 'Cấu hình dịch vụ AI cần được quản trị viên kiểm tra.',
  ai_timeout: 'Dịch vụ AI đã hết thời gian chờ.',
  ai_rate_limited: 'Dịch vụ AI đang quá tải. Hãy thử lại sau.',
  ai_unavailable: 'Dịch vụ AI tạm thời không khả dụng.',
  ai_provider_request_error: 'Dịch vụ AI chưa xử lý được yêu cầu này.',
  ai_invalid_response: 'Dịch vụ AI trả về phản hồi không hợp lệ.',
  ai_incomplete_response: 'Dịch vụ AI chưa hoàn tất phản hồi.',
  ai_refused: 'Dịch vụ AI chưa thể nhận xét bài viết này. Hãy chỉnh lại nội dung trước khi gửi.',
  ai_qa_fixture_only: 'Máy chủ đang ở chế độ kiểm thử, chỉ nhận bài mẫu của bộ QA. Hãy chạy Django với cấu hình AI thật để sửa bài viết của bạn.',
  ai_request_expired: 'Yêu cầu phản hồi này đã hết hạn.',
  ai_request_failed: 'Yêu cầu phản hồi trước đó đã thất bại.',
  internal_error: 'Có lỗi khi xử lý yêu cầu phản hồi AI.',
}

export function feedbackFailureMessage(code: string | null) {
  return code !== null && Object.hasOwn(providerErrors, code) ? providerErrors[code] : 'Không thể hoàn tất phản hồi AI.'
}

export function isKnownFeedbackFailure(code: string | null) {
  return code !== null && code !== 'internal_error' && Object.hasOwn(providerErrors, code)
}

export function describeSubmissionError(error: ApiError | null) {
  if (error?.code === 'request_in_progress') {
    return 'Bài viết vẫn đang được xử lý. Hãy xem lịch sử hoặc thử kiểm tra lại sau.'
  }
  if (error?.status === 429) {
    const wait = error.retryAfterSeconds
    return wait && wait > 0
      ? `Bạn đã đạt giới hạn gửi. Hãy thử lại sau ${Math.ceil(wait / 60)} phút.`
      : 'Bạn đã đạt giới hạn gửi. Hãy đợi rồi thử lại.'
  }
  if (error?.code === 'feedback_write_timeout') {
    return 'Đã hết thời gian chờ ở trình duyệt. Hãy kiểm tra lịch sử hoặc thử lại bằng cùng mã gửi.'
  }
  if (error?.status === 401 || error?.code === 'csrf_failed') {
    return 'Hãy kiểm tra lại phiên đăng nhập trước khi gửi lại.'
  }
  if (error?.status === 403) return 'Bạn không có quyền gửi bài viết này.'
  if (error?.status === 400) return 'Hãy kiểm tra lại bài viết. Nội dung cần có từ 3 đến 5.000 ký tự.'
  if (error?.code === 'idempotency_conflict') {
    return 'Mã gửi này đã được dùng với nội dung khác. Hãy kiểm tra lịch sử trước khi gửi bài mới.'
  }
  if (error && (isKnownFeedbackFailure(error.code) || error.status === 409)) return feedbackFailureMessage(error.code)
  return 'Chưa xác nhận được kết quả. Hãy kiểm tra lịch sử hoặc thử lại bằng cùng mã gửi.'
}

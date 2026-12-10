import type { ApiError } from '../../shared/api/errors'
import { learningTimeoutCode } from './api'
import type { LearningSnapshot } from './useLearningResource'

function messageForLoadError(error: ApiError | null): string {
  if (error?.status === 401) return 'Chưa xác nhận được phiên để tải dữ liệu.'
  if (error?.status === 403) return 'Bạn không có quyền xem dữ liệu này.'
  if (error?.code === learningTimeoutCode) return 'Quá thời gian chờ tải dữ liệu.'
  if (error?.kind === 'network') return 'Không thể kết nối. Hãy kiểm tra mạng rồi thử lại.'
  if (error?.kind === 'invalid-response') return 'Dữ liệu từ máy chủ không đúng định dạng.'
  return 'Không thể tải dữ liệu. Vui lòng thử lại.'
}

export default function LearningLoadError({ error, retry, retaining = false }: { error: ApiError | null; retry: () => void; retaining?: boolean }) {
  return (
    <div className="learning-panel learning-state">
      <p role="alert">{messageForLoadError(error)}{retaining && ' Đang hiển thị dữ liệu từ lần tải thành công gần nhất.'}</p>
      {error?.requestId && <p className="learning-state__reference">Mã hỗ trợ: {error.requestId}</p>}
      {error?.status !== 403 && <button className="learning-action" type="button" onClick={retry}>Thử lại</button>}
    </div>
  )
}

export function LearningRefreshStatus({ state, retry }: { state: LearningSnapshot<unknown>; retry: () => void }) {
  if (state.status === 'stale') return <LearningLoadError error={state.error} retry={retry} retaining />
  if (state.status === 'refreshing') return <p className="learning-panel" role="status">Đang cập nhật dữ liệu…</p>
  return null
}

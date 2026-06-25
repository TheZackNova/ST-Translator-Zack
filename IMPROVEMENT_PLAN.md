# Kế hoạch fix bug & cải thiện UI/UX — ST Card Translator

> Tổng hợp từ review codebase ngày 2026-06-24. Ưu tiên theo impact thực tế (gây crash, mất data, hoặc cản trở UX nặng).
> Cập nhật 2026-06-24: Toàn bộ 10 bug đã được fix.

---

## ✅ BUG ĐÃ FIX

### Critical — Race condition & memory leak

| # | Bug | Vị trí | Fix đã áp dụng |
|---|-----|--------|----------------|
| ✅ 1 | **useEffect chạy vô hạn** — `loadStateFromIDB` không memoized | [App.tsx](src/App.tsx) | Dùng selector riêng `useStore(s => s.loadStateFromIDB)` + `deps: []` |
| ✅ 2 | **Blob URL leak** — `setCard()` đọc `_blobUrl` từ stale state | [store.ts](src/store.ts) | Chuyển `revokeObjectURL` vào trong `set()` callback |
| ✅ 3 | **Toast setTimeout không cleanup** | [store.ts](src/store.ts) | `_toastTimers` Map, `clearTimeout` trong `removeToast()` |
| ✅ 4 | **Debounced IDB writes mất khi đóng tab** | [idb.ts](src/utils/idb.ts) | Store value trong timer Map + `beforeunload` gọi `flushAll()` |

### Error handling — promise hang & silent fail

| # | Bug | Vị trí | Fix đã áp dụng |
|---|-----|--------|----------------|
| ✅ 5 | **IDB.set/remove/clearPrefix** catch block không throw | [idb.ts](src/utils/idb.ts) | Thêm `throw e` trong mỗi catch block |
| ✅ 6 | **JSON.parse không try-catch** trong mvuSync | [mvuSync.ts](src/utils/mvuSync.ts) | Wrap try-catch, throw `Error('AI returned invalid JSON: ...')` |
| ✅ 7 | **PNG split không check length** — `split(',')[1]` crash | [pngHandler.ts](src/utils/pngHandler.ts) | Check `parts.length < 2` trước khi dùng |

### Edge cases

| # | Bug | Vị trí | Fix đã áp dụng |
|---|-----|--------|----------------|
| ✅ 8 | **contentField.translated undefined** | [useTranslation.ts](src/hooks/useTranslation.ts) | Đã an toàn sẵn — tất cả 5 chỗ có `\|\| contentField.original \|\| ''` |
| ✅ 9 | **`sb[0].indexOf(sb[1])` sai khi `sb[1]` là empty string** | [surgical.ts](src/utils/surgical.ts) | Tính `innerStart` bằng `indexOf('>') + 1` thay vì `indexOf(content)` |
| ✅ 10 | **`im[1] ?? im[2]` có thể undefined → indexOf trả -1** | [surgical.ts](src/utils/surgical.ts) | Thêm `if (val == null) continue` + `if (vIdx < 0) continue` |

---

## 🎨 UI/UX — CÒN LẠI

### High impact (làm trước)

| # | Vấn đề | Vị trí | Fix |
|---|--------|--------|-----|
| A | **Grid columns cứng 100px** cho actions → cắt nút trên màn <1200px | [index.css:551-634](src/index.css#L551-L634) | Dùng `min-content` hoặc stack rows ở breakpoint 1200px |
| B | **Row height estimation sai** khi có error message dài → virtual list bị overlap | [FieldEditor.tsx:1030-1066](src/components/FieldEditor.tsx#L1030-L1066) | Tính thêm height cho `field.error` |
| C | **Advanced Settings 15+ controls một chỗ** | [ProxyConfig.tsx:487-792](src/components/ProxyConfig.tsx#L487-L792) | Tách 3 nhóm: Performance / Sampling / Output, dùng collapse |
| D | **Model Routing chôn sâu** trong nested groups → user không thấy | [TranslateConfig.tsx:532-642](src/components/TranslateConfig.tsx#L532-L642) | Thêm badge "N groups overridden" ở top, tách thành panel riêng |
| E | **Verify button bar 6 nút wrap không rõ ưu tiên** | [VerifyPanel.tsx:476-534](src/components/VerifyPanel.tsx#L476-L534) | Giữ 4 nút chính, dồn rest vào "More Options" dropdown |

### Medium impact

| # | Vấn đề | Vị trí | Fix |
|---|--------|--------|-----|
| F | **Field search không hoạt động** dù có UI | [FieldEditor.tsx](src/components/FieldEditor.tsx) | Implement filter theo label + original |
| G | **Resume chunk không có UI** | [FieldEditor.tsx](src/components/FieldEditor.tsx) | Thêm nút "Resume from Chunk X" khi `failedChunkIndex` set |
| H | **Toast 5s quá ngắn** cho error dài | [store.ts](src/store.ts) | Dynamic theo độ dài hoặc tối thiểu 8s cho error |
| I | **Lazy modal load không tên** (AiCompanionPanel 199KB) | [App.tsx](src/App.tsx) | LazyFallback với label theo modal |
| J | **Responsive breakpoint 900px quá muộn** cho tablet 12" | [index.css:682-690](src/index.css#L682-L690) | Thêm breakpoint 768px collapse sidebar |
| K | **Max Tokens cho phép 1M không cảnh báo** | [ProxyConfig.tsx:519-520](src/components/ProxyConfig.tsx#L519-L520) | Warning badge nếu >100K |
| L | **Log truncate 300 im lặng** | [TranslationProgress.tsx:88-131](src/components/TranslationProgress.tsx#L88-L131) | Banner "Showing 300 of N" + nút Clear |

### Low impact (polish)

| # | Vấn đề | Fix |
|---|--------|-----|
| M | API Key Eye icon không đổi màu khi toggle | Thêm color theo state |
| N | Verify badge ẩn khi 0 issues | Hiện "✅ No issues" rõ ràng |
| O | ETA show "--" không giải thích | "(calculating...)" + tooltip |
| P | Section name truncate không có tooltip | Thêm `title={fullName}` |
| Q | Empty state 4 step circles vỡ trên mobile | Stack list trên <600px |

---

## 📋 Tiến độ

- ~~**Sprint 1 — Critical bugs**: #1–#10~~ ✅ **DONE** (2026-06-24)
- ~~**Sprint 2 — High impact UX**: A, B, C, D, E~~ ✅ **DONE** (2026-06-25)
- ~~**Sprint 3 — Polish**: F, G, H, I, J, K, L, M, N, O, P, Q~~ ✅ **DONE** (2026-06-25)

---

## Phụ lục — Context

**Tech stack**: React 19 + TypeScript + Vite 8 + Zustand 5 + TailwindCSS 4
**Codebase size**: ~40K dòng, src/ chia: components/, hooks/, utils/, types/, i18n/, workers/
**Components lớn nhất**: AiCompanionPanel 199KB, VerifyPanel 68KB, TranslateConfig 67KB, FieldEditor 63KB, EjsCreatorPanel 63KB

**Bug pattern phổ biến đã xử lý**:
1. Catch block nuốt lỗi không return/throw → promise hang
2. Async cleanup không track (setTimeout, blob URL)
3. Array/regex group access không check bounds
4. Stale closure trong store khi đọc `getState()` trước `set()`

**UX pattern còn cần sửa**:
1. Forms dài thiếu disclosure pattern (Advanced sections quá dày)
2. Virtual list row height estimation không tính error/multiline
3. Button bars wrap không có thứ tự ưu tiên rõ
4. Responsive breakpoints muộn (900px) cho thiết bị trung bình

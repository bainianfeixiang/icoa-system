const dangerousExtensions = new Set([
  'apk', 'bat', 'cmd', 'com', 'cpl', 'exe', 'hta', 'htm', 'html', 'js', 'jse',
  'msi', 'msp', 'pif', 'ps1', 'reg', 'scr', 'svg', 'vbe', 'vbs', 'wsf', 'wsh'
])

function fileExtension(name) {
  const parts = String(name || '').toLowerCase().split('.')
  return parts.length > 1 ? parts.pop() : ''
}

export function validateUploadFile(file, options = {}) {
  const maxSizeMb = options.maxSizeMb || 50
  const allowedExtensions = options.allowedExtensions || null
  const extension = fileExtension(file?.name)

  if (!file) return '未选择文件'
  if (!extension) return '文件必须包含扩展名'
  if (dangerousExtensions.has(extension)) return `不允许上传 .${extension} 文件`
  if (allowedExtensions && !allowedExtensions.includes(extension)) {
    return `仅支持 ${allowedExtensions.map(item => `.${item}`).join('、')} 文件`
  }
  if (file.size > maxSizeMb * 1024 * 1024) return `文件大小不能超过 ${maxSizeMb} MB`
  return ''
}

export function safeExternalUrl(value, allowedOrigins = []) {
  try {
    const url = new URL(value, window.location.origin)
    if (url.protocol !== 'https:' && url.origin !== window.location.origin) return ''
    if (allowedOrigins.length && !allowedOrigins.includes(url.origin)) return ''
    return url.href
  } catch {
    return ''
  }
}

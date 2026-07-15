import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { createKnowledgeFiles, knowledgeCategories } from '../config/appConstants'

export function useKnowledge({ api, token, user, isSystemAdmin, isDemoToken }) {
  const knowledgeKeyword = ref('')
  const knowledgeCategory = ref('全部')
  const knowledgeFiles = ref(createKnowledgeFiles())
  const knowledgeUploadDialog = ref(false)
  const knowledgePreviewDialog = ref(false)
  const selectedKnowledgeFile = ref(null)
  const knowledgeUploadFile = ref(null)
  const knowledgeUploadForm = reactive({ title: '', category: '制度模板库', owner: '运营部', summary: '' })

  const filteredKnowledgeFiles = computed(() => knowledgeFiles.value.filter(item => {
    const categoryMatches = knowledgeCategory.value === '全部' || item.category === knowledgeCategory.value
    const word = knowledgeKeyword.value.trim()
    return categoryMatches && (!word || item.title.includes(word) || item.category.includes(word) || String(item.summary || '').includes(word))
  }))

  async function loadKnowledgeFiles() {
    if (isDemoToken(token.value)) return
    const res = await api.get('/knowledge')
    if (res.data.code === 200) knowledgeFiles.value = res.data.data
  }

  function openKnowledgeUpload() {
    Object.assign(knowledgeUploadForm, {
      title: '',
      category: knowledgeCategory.value === '全部' ? '通用资料' : knowledgeCategory.value,
      owner: user.value?.real_name || '运营人员',
      summary: ''
    })
    knowledgeUploadFile.value = null
    knowledgeUploadDialog.value = true
  }

  function handleKnowledgeFileChange(file) {
    knowledgeUploadFile.value = file.raw
    if (!knowledgeUploadForm.title) {
      knowledgeUploadForm.title = file.name.replace(/\.[^.]+$/, '')
    }
  }

  async function saveKnowledgeUpload() {
    if (!knowledgeUploadFile.value) {
      ElMessage.warning('请先选择需要上传的知识文件')
      return
    }
    const file = knowledgeUploadFile.value
    if (!isDemoToken(token.value)) {
      const form = new FormData()
      form.append('file', file)
      form.append('title', knowledgeUploadForm.title || file.name)
      form.append('category', knowledgeUploadForm.category)
      form.append('owner', knowledgeUploadForm.owner || '运营部')
      form.append('summary', knowledgeUploadForm.summary || '')
      const res = await api.post('/knowledge/upload', form)
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '知识文件上传失败')
        return
      }
      await loadKnowledgeFiles()
    } else {
      const type = (file.name.split('.').pop() || 'FILE').toUpperCase()
      const url = URL.createObjectURL(file)
      knowledgeFiles.value.unshift({
        title: knowledgeUploadForm.title || file.name,
        category: knowledgeUploadForm.category,
        type,
        updated: new Date().toISOString().slice(0, 10),
        owner: knowledgeUploadForm.owner || '运营部',
        uploader: user.value?.real_name || user.value?.username || '系统管理员',
        summary: knowledgeUploadForm.summary,
        url
      })
    }
    knowledgeUploadDialog.value = false
    ElMessage.success('知识文件已上传到知识库原型列表，可预览和下载')
  }

  function previewKnowledge(row) {
    selectedKnowledgeFile.value = row
    knowledgePreviewDialog.value = true
  }

  function downloadKnowledge(row) {
    if (row.url) {
      const link = document.createElement('a')
      link.href = row.url
      link.download = `${row.title}.${String(row.type || 'file').toLowerCase()}`
      link.click()
      return
    }
    ElMessage.success('示例知识文件已触发下载，正式版将对接文件存储')
  }

  function canDeleteKnowledge(row) {
    return isSystemAdmin.value || row.uploader === (user.value?.real_name || user.value?.username)
  }

  async function deleteKnowledge(row) {
    if (!canDeleteKnowledge(row)) {
      ElMessage.warning('仅系统管理员或上传者可以删除知识库文件')
      return
    }
    if (!isDemoToken(token.value) && row.id) {
      const res = await api.delete(`/knowledge/${row.id}`)
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '知识文件删除失败')
        return
      }
      await loadKnowledgeFiles()
    } else {
      const index = knowledgeFiles.value.indexOf(row)
      if (index >= 0) knowledgeFiles.value.splice(index, 1)
    }
    ElMessage.success('知识文件已删除')
  }

  return {
    knowledgeKeyword,
    knowledgeCategories,
    knowledgeCategory,
    knowledgeFiles,
    filteredKnowledgeFiles,
    knowledgeUploadDialog,
    knowledgePreviewDialog,
    selectedKnowledgeFile,
    knowledgeUploadFile,
    knowledgeUploadForm,
    loadKnowledgeFiles,
    openKnowledgeUpload,
    handleKnowledgeFileChange,
    saveKnowledgeUpload,
    previewKnowledge,
    downloadKnowledge,
    canDeleteKnowledge,
    deleteKnowledge
  }
}

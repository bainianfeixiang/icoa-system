import { splitCertificationSubjects } from './certification'
import { findCrmRegionPath } from '../utils/crmRegion'

export function fromCrmCustomer(row) {
  // serviceInterest 在 API 中是逗号分隔字符串，UI 中是数组
  let serviceInterestArray = []
  if (row.serviceInterest) {
    serviceInterestArray = Array.isArray(row.serviceInterest) ? row.serviceInterest : String(row.serviceInterest).split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  } else if (row.service_interest) {
    serviceInterestArray = Array.isArray(row.service_interest) ? row.service_interest : String(row.service_interest).split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  }
  const regionPath = findCrmRegionPath(row.region)
  const customerMotive = Array.isArray(row.customerMotive)
    ? row.customerMotive
    : String(row.customerMotive || row.customer_motive || '').split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  const decisionRoles = Array.isArray(row.decisionRoles)
    ? row.decisionRoles
    : String(row.decisionRoles || row.decision_roles || '').split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  return {
    id: row.id,
    customerCode: row.customerCode || row.customer_code || '',
    customerName: row.customerName || row.customer_name || '',
    creditCode: row.creditCode || row.credit_code || '',
    contactName: row.contactName || row.contact_name || '',
    contactPhone: row.contactPhone || row.contact_phone || '',
    wechat: row.wechat || '',
    address: row.address || '',
    region: row.region || '',
    regionPath: regionPath,
    industry: row.industry || '',
    source: row.source || '电话营销',
    serviceInterest: serviceInterestArray,
    customerMotive,
    priceSensitivity: row.priceSensitivity || row.price_sensitivity || '中',
    needClarity: row.needClarity || row.need_clarity || '一般',
    timeUrgency: row.timeUrgency || row.time_urgency || '正常',
    decisionRoles,
    demandScore: Number(row.demandScore ?? row.demand_score ?? 0),
    demandLevel: row.demandLevel || row.demand_level || '',
    tags: row.tags || '',
    customerLevel: row.customerLevel || row.customer_level || '中意向',
    communicationStatus: row.communicationStatus || row.communication_status || '第一次沟通',
    status: row.status || '新客户',
    dealStatus: row.dealStatus || row.deal_status || '未成交',
    poolType: row.poolType || row.pool_type || 'public',
    ownerId: row.ownerId || row.owner_id || '',
    ownerName: row.ownerName || row.owner_name || '',
    markerColor: row.markerColor || row.marker_color || 'middle',
    pinned: row.pinned === true || row.pinned === 1 || row.pinned === '1',
    createdByName: row.createdByName || row.created_by_name || '',
    createdAt: row.createdAt || row.created_at || '',
    releaseAt: row.releaseAt || row.release_at || '',
    privateStartedAt: row.privateStartedAt || row.private_started_at || '',
    privateHeldDays: row.privateHeldDays ?? row.private_held_days ?? '',
    lastPrivateOwnerName: row.lastPrivateOwnerName || row.last_private_owner_name || '',
    publicSourceOwnerName: row.publicSourceOwnerName || row.public_source_owner_name || '',
    publicSourceAt: row.publicSourceAt || row.public_source_at || '',
    releaseReason: row.releaseReason || row.release_reason || '',
    protectedUntil: row.protectedUntil || row.protected_until || '',
    protectedReason: row.protectedReason || row.protected_reason || '',
    nextFollowDate: row.nextFollowDate || row.next_follow_date || '',
    lastFollowAt: row.lastFollowAt || row.last_follow_at || '',
    latestCommunicationContent: row.latestCommunicationContent || '',
    latestCommunicationTime: row.latestCommunicationTime || '',
    latestCommunicationMethod: row.latestCommunicationMethod || '',
    remark: row.remark || '',
    updatedAt: row.updatedAt || row.updated_at || ''
  }
}



export function nextOpportunityCode() {
  const now = new Date()
  const month = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const suffix = String(Date.now()).slice(-3)
  return `SJ-${month}-${suffix}`
}



export function parseOpportunityAttachments(value) {
  if (Array.isArray(value)) return value
  try {
    const rows = JSON.parse(value || '[]')
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}



export function parseOpportunityObject(value) {
  if (value && typeof value === 'object') return value
  try {
    const row = JSON.parse(value || 'null')
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null
  } catch {
    return null
  }
}



export function fromOpportunity(row) {
  const originCustomerSnapshot = parseOpportunityObject(row.originCustomerSnapshot || row.origin_customer_snapshot || row.originCustomerSnapshotJson || row.origin_customer_snapshot_json)
  return {
    id: row.id,
    code: row.code,
    customer: row.customer,
    contact: row.contact,
    phone: row.phone,
    type: row.type || '其他',
    title: row.title,
    source: row.source || '',
    stage: row.stage || row.result_status || '跟进中',
    resultStatus: row.resultStatus || row.result_status || row.stage || '跟进中',
    crmCustomerId: row.crmCustomerId || row.crm_customer_id || '',
    sourceCustomerPool: row.sourceCustomerPool || row.source_customer_pool || '',
    convertedProjectId: row.convertedProjectId || row.converted_project_id || '',
    convertedContractId: row.convertedContractId || row.converted_contract_id || '',
    amount: row.amount || 0,
    certificationCompany: row.certificationCompany || row.certification_company || row.purchaseCompany || row.purchase_company || '',
    certificationScope: row.certificationScope || row.certification_scope || row.type || '',
    hasCnas: (row.hasCnas || row.has_cnas || '').toUpperCase() === 'CNAS' ? '带CNAS' : (row.hasCnas || row.has_cnas || '带CNAS'),
    initialAuditQuote: row.initialAuditQuote ?? row.initial_audit_quote ?? row.initialQuote ?? row.initial_quote ?? 0,
    annualAuditQuote: row.annualAuditQuote ?? row.annual_audit_quote ?? 0,
    confirmedInitialAuditPrice: row.confirmedInitialAuditPrice ?? row.confirmed_initial_audit_price ?? row.finalQuote ?? row.final_quote ?? 0,
    confirmedAnnualAuditPrice: row.confirmedAnnualAuditPrice ?? row.confirmed_annual_audit_price ?? 0,
    initialQuote: row.initialQuote ?? row.initial_quote ?? row.initialAuditQuote ?? row.initial_audit_quote ?? 0,
    finalQuote: row.finalQuote ?? row.final_quote ?? row.confirmedInitialAuditPrice ?? row.confirmed_initial_audit_price ?? 0,
    purchaseCompany: row.purchaseCompany || row.purchase_company || row.certificationCompany || row.certification_company || '',
    settlementPrice: row.settlementPrice ?? row.settlement_price ?? 0,
    netSalesAmount: row.netSalesAmount ?? row.net_sales_amount ?? 0,
    owner: row.owner || row.owner_name || '',
    createdAt: row.createdAt || row.business_date || row.created_at || '',
    archiveDate: row.archiveDate || row.archive_date || '',
    archiveNote: row.archiveNote || row.archive_note || '',
    archived: row.archived === true || row.archived === 1,
    quoteRecords: parseOpportunityAttachments(row.quoteRecords || row.quote_records || row.quoteRecordsJson || row.quote_records_json),
    contractRecords: parseOpportunityAttachments(row.contractRecords || row.contract_records || row.contractRecordsJson || row.contract_records_json),
    implementationRecords: parseOpportunityAttachments(row.implementationRecords || row.implementation_records || row.implementationRecordsJson || row.implementation_records_json),
    customerProfile: row.customerProfile || row.customer_profile || originCustomerSnapshot || null,
    originCustomerSnapshot,
    attachments: parseOpportunityAttachments(row.attachments || row.attachmentsJson || row.attachments_json)
  }
}



export function fromCert(row) {
  const parsedSubjects = splitCertificationSubjects(row.certification_subject)
  return { id: row.id, certifiedCompany: row.certified_company, certificationBody: row.certification_body, certificationSubject: row.certification_subject, certificationSubjects: parsedSubjects.selected, otherCertificationSubject: parsedSubjects.other, certificationStandard: row.certification_standard, customerContact: row.customer_contact, customerPhone: row.customer_phone, certificateNo: row.certificate_no, certPrice: row.cert_price, purchasePrice: row.purchase_price, netSalesAmount: row.net_sales_amount, initialAuditDate: row.initial_audit_date, issueDate: row.issue_date, expiryDate: row.expiry_date, annualReviewPlan: row.annual_review_plan, nextReviewDate: row.next_review_date, status: row.status, ownerName: row.owner_name, remark: row.remark }
}



export function fromOperatorPatent(row) {
  return { id: row.id, patentNo: row.patent_no, operatorCustomer: row.operator_customer, belongCompany: row.belong_company, clientCompanyContact: row.client_company_contact, patentName: row.patent_name, patentType: row.patent_type || '发明专利', patentSummary: row.patent_summary, customerContact: row.customer_contact, orderAmount: row.order_amount || row.quote_amount || 0, purchaseAmount: row.purchase_amount || row.purchase_cost || 0, paymentAmount: row.payment_amount || 0, disclosureStatus: row.disclosure_status || '未提供', searchReportStatus: row.search_report_status || '未检索', currentProgress: row.current_progress || '待交底', archiveStatus: row.archive_status || '待补齐', remark: row.remark }
}



export function fromContract(row) {
  return {
    id: row.id, contractNo: row.contract_no, sourceOpportunityId: row.source_opportunity_id || '', companyId: row.company_id || '', templateId: row.template_id || '', templateVersion: row.template_version || '', contractName: row.contract_name, contractType: row.contract_type || '其他项目', customerName: row.customer_name, clientCompany: row.client_company, contactName: row.contact_name, contactPhone: row.contact_phone, relatedBizType: row.related_biz_type, relatedBizNo: row.related_biz_no, relatedBizName: row.related_biz_name,
    contractAmount: row.contract_amount || 0, purchaseAmount: row.purchase_amount || 0, paymentAmount: row.payment_amount || 0, invoiceAmount: row.invoice_amount || 0,
    initialAuditContractAmount: row.initial_audit_contract_amount || 0, initialAuditPurchaseAmount: row.initial_audit_purchase_amount || 0, initialAuditPaymentAmount: row.initial_audit_payment_amount || 0, initialAuditInvoiceAmount: row.initial_audit_invoice_amount || 0,
    supervisionAuditContractAmount: row.supervision_audit_contract_amount || 0, supervisionAuditPurchaseAmount: row.supervision_audit_purchase_amount || 0, supervisionAuditPaymentAmount: row.supervision_audit_payment_amount || 0, supervisionAuditInvoiceAmount: row.supervision_audit_invoice_amount || 0,
    recertificationAuditContractAmount: row.recertification_audit_contract_amount || 0, recertificationAuditPurchaseAmount: row.recertification_audit_purchase_amount || 0, recertificationAuditPaymentAmount: row.recertification_audit_payment_amount || 0, recertificationAuditInvoiceAmount: row.recertification_audit_invoice_amount || 0,
    contractCategory: row.contract_category || 'certification', otherFeeItemsJson: row.other_fee_items_json || '', initialCertificationFee: row.initial_certification_fee ?? row.initial_audit_contract_amount ?? 0, annualSupervisionFee: row.annual_supervision_fee ?? row.supervision_audit_contract_amount ?? 0, enterpriseMaterialFee: row.enterprise_material_fee ?? row.recertification_audit_contract_amount ?? 0, otherFeeName: row.other_fee_name || '', otherFeeAmount: row.other_fee_amount || 0,
    initialPaid: row.initial_paid != null ? Boolean(row.initial_paid) : Number(row.initial_audit_payment_amount || 0) > 0, initialPaymentAmount: row.initial_payment_amount ?? row.initial_audit_payment_amount ?? 0, annualPaid: row.annual_paid != null ? Boolean(row.annual_paid) : Number(row.supervision_audit_payment_amount || 0) > 0, annualPaymentAmount: row.annual_payment_amount ?? row.supervision_audit_payment_amount ?? 0, materialPaid: row.material_paid != null ? Boolean(row.material_paid) : Number(row.recertification_audit_payment_amount || 0) > 0, materialPaymentAmount: row.material_payment_amount ?? row.recertification_audit_payment_amount ?? 0, otherPaid: Boolean(row.other_paid), otherPaymentAmount: row.other_payment_amount || 0,
    contractCourierNo: row.contract_courier_no || '', basicNote: row.basic_note || '', contractNote: row.contract_note || '', processNote: row.process_note || '', paymentNote: row.payment_note || '', archiveNote: row.archive_note || '',
    contractStatus: row.contract_status || '草拟中', signDate: row.sign_date, effectiveDate: row.effective_date, expiryDate: row.expiry_date, nextPaymentDate: row.next_payment_date, riskNote: row.risk_note, remark: row.remark
  }
}

export function fromPaper(row) {
  return { id: row.id, customerName: row.customer_name, businessTime: row.business_time, orderTime: row.order_time, paperTitle: row.paper_title, authorInfo: row.author_info, journalName: row.journal_name, journalLevel: row.journal_level, acceptanceStatus: row.acceptance_status, publishDate: row.publish_date, indexedStatus: row.indexed_status, currentProgress: row.current_progress, ownerName: row.owner_name, remark: row.remark }
}



export function fromTrademark(row) {
  return { id: row.id, trademarkNo: row.trademark_no, projectId: row.project_id, customerName: row.customer_name, belongCompany: row.belong_company, applicantName: row.applicant_name, trademarkName: row.trademark_name, trademarkType: row.trademark_type || '文字', trademarkClass: row.trademark_class, agencyName: row.agency_name, customerContact: row.customer_contact, customerPhone: row.customer_phone, applicationNo: row.application_no, registrationNo: row.registration_no, orderAmount: row.order_amount || 0, purchaseAmount: row.purchase_amount || 0, paymentAmount: row.payment_amount || 0, currentProgress: row.current_progress || '资料收集', status: row.status || '进行中', archiveStatus: row.archive_status || '未上传', submitDate: row.submit_date, acceptanceDate: row.acceptance_date, finishDate: row.finish_date, ownerName: row.owner_name, remark: row.remark }
}



export function fromProject(row) {
  return {
    id: row.id,
    excelSeq: row.excel_seq,
    sourceOpportunityId: row.source_opportunity_id || '',
    projectName: row.project_name,
    projectType: row.project_type,
    customerName: row.customer_name,
    businessTime: row.business_time,
    orderTime: row.order_time,
    projectAmount: row.project_amount,
    purchaseUnit: row.purchase_unit,
    purchaseAmount: row.purchase_amount,
    netSalesAmount: row.net_sales_amount,
    paymentTime: row.payment_time,
    paymentAmount: row.payment_amount,
    unpaidAmount: row.unpaid_amount,
    companyName: row.company_name,
    departmentName: row.department_name,
    ownerName: row.owner_name,
    status: row.status,
    currentStage: row.current_stage,
    priority: row.priority,
    startDate: row.start_date,
    plannedFinishDate: row.planned_finish_date,
    actualFinishDate: row.actual_finish_date,
    latestProgress: row.latest_progress,
    riskNote: row.risk_note,
    remark: row.remark
  }
}



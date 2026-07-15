export function defaultProject() {
  return { id: '', excelSeq: '', sourceOpportunityId: '', projectName: '', projectType: '软著', customerName: '', businessTime: '', orderTime: '', projectAmount: 0, purchaseUnit: '', purchaseAmount: 0, netSalesAmount: 0, paymentTime: '', paymentAmount: 0, unpaidAmount: 0, companyName: '', departmentName: '', ownerName: '', status: '进行中', currentStage: '', priority: '中', startDate: '', plannedFinishDate: '', actualFinishDate: '', latestProgress: '', riskNote: '', remark: '' }
}



export function defaultAnnouncement() {
  return { title: '', scope: '全员', publisher: '运营部', publishDate: new Date().toISOString().slice(0, 10), expireDate: '', status: '草稿', pinned: false, summary: '' }
}



export function defaultGlobalPopup() {
  const now = new Date()
  now.setSeconds(0, 0)
  return {
    id: '',
    title: '',
    content: '',
    level: '普通',
    receiveScope: '全员',
    targetType: 'all',
    targetRoleCodes: [],
    targetDepartmentNames: [],
    targetUserIds: [],
    repeatMode: 'once',
    contentFormat: 'text',
    status: '草稿',
    effectiveAt: now.toISOString().slice(0, 16).replace('T', ' '),
    expireAt: '',
    requireConfirm: true,
    targetUrl: '',
    attachmentName: '',
    attachmentUrl: '',
    attachmentType: ''
  }
}



export function defaultOpportunity() {
  return { id: '', code: '', crmCustomerId: '', sourceCustomerPool: '', convertedProjectId: '', convertedContractId: '', customer: '', contact: '', phone: '', type: '认证', title: '', source: '官网咨询', resultStatus: '跟进中', amount: 0, certificationCompany: '', certificationScope: '', hasCnas: '带CNAS', initialAuditQuote: 0, annualAuditQuote: 0, confirmedInitialAuditPrice: 0, confirmedAnnualAuditPrice: 0, initialQuote: 0, finalQuote: 0, purchaseCompany: '', settlementPrice: 0, netSalesAmount: 0, owner: '', createdAt: new Date().toISOString().slice(0, 10), archiveDate: '', archiveNote: '', quoteRecords: [], contractRecords: [], implementationRecords: [], customerProfile: null, attachments: [] }
}



export function defaultCrmCustomer() {
  return { id: '', customerCode: '', customerName: '', creditCode: '', contactName: '', contactPhone: '', wechat: '', address: '', region: '', regionPath: [], industry: '', source: '电话营销', serviceInterest: [], customerMotive: [], priceSensitivity: '中', needClarity: '一般', timeUrgency: '正常', decisionRoles: [], demandScore: 0, demandLevel: '', tags: '', customerLevel: 'B', communicationStatus: '第一次沟通', status: '新客户', dealStatus: '未成交', poolType: 'private', markerColor: 'middle', pinned: false, protectedUntil: '', protectedReason: '', nextFollowDate: '', releaseAt: '', remark: '', createdByName: '', createdAt: '' }
}



export function defaultCrmCommunicationRecord() {
  return { communicationTime: new Date().toISOString().slice(0, 16).replace('T', ' '), communicationMethod: '电话', content: '' }
}



export function defaultCert() {
  return { id: '', certifiedCompany: '', certificationBody: '', certificationSubject: '', certificationSubjects: [], otherCertificationSubject: '', certificationStandard: '', customerContact: '', customerPhone: '', certificateNo: '', certPrice: 0, purchasePrice: 0, netSalesAmount: 0, initialAuditDate: '', issueDate: '', expiryDate: '', annualReviewPlan: '', nextReviewDate: '', status: '审核安排中', ownerName: '', remark: '' }
}



export function defaultOperatorPatent() {
  return { id: '', patentNo: '', operatorCustomer: '', belongCompany: '', clientCompanyContact: '', patentName: '', patentType: '发明专利', patentSummary: '', customerContact: '', orderAmount: 0, purchaseAmount: 0, paymentAmount: 0, disclosureStatus: '未提供', searchReportStatus: '未检索', currentProgress: '待交底', archiveStatus: '待补齐', remark: '' }
}



export function defaultContract() {
  return {
    id: '', contractNo: '', sourceOpportunityId: '', companyId: '', templateId: '', templateVersion: '', contractName: '', contractType: '其他项目', customerName: '', clientCompany: '', contactName: '', contactPhone: '', relatedBizType: '', relatedBizNo: '', relatedBizName: '',
    contractAmount: 0, purchaseAmount: 0, paymentAmount: 0, invoiceAmount: 0,
    initialAuditContractAmount: 0, initialAuditPurchaseAmount: 0, initialAuditPaymentAmount: 0, initialAuditInvoiceAmount: 0,
    supervisionAuditContractAmount: 0, supervisionAuditPurchaseAmount: 0, supervisionAuditPaymentAmount: 0, supervisionAuditInvoiceAmount: 0,
    recertificationAuditContractAmount: 0, recertificationAuditPurchaseAmount: 0, recertificationAuditPaymentAmount: 0, recertificationAuditInvoiceAmount: 0,
    contractCategory: 'certification', otherFeeItemsJson: '', initialCertificationFee: 0, annualSupervisionFee: 0, enterpriseMaterialFee: 0, otherFeeName: '', otherFeeAmount: 0,
    initialPaid: false, initialPaymentAmount: 0, annualPaid: false, annualPaymentAmount: 0, materialPaid: false, materialPaymentAmount: 0, otherPaid: false, otherPaymentAmount: 0,
    contractCourierNo: '', basicNote: '', contractNote: '', processNote: '', paymentNote: '', archiveNote: '',
    contractStatus: '草拟中', signDate: '', effectiveDate: '', expiryDate: '', nextPaymentDate: '', riskNote: '', remark: ''
  }
}

export function defaultPaper() {
  return { id: '', customerName: '', businessTime: '', orderTime: '', paperTitle: '', authorInfo: '', journalName: '', journalLevel: '知网', acceptanceStatus: '未收到', publishDate: '', indexedStatus: '未检索', currentProgress: '撰写中', ownerName: '', remark: '' }
}



export function defaultTrademark() {
  return { id: '', trademarkNo: '', projectId: '', customerName: '', belongCompany: '', applicantName: '', trademarkName: '', trademarkType: '文字', trademarkClass: '', agencyName: '', customerContact: '', customerPhone: '', applicationNo: '', registrationNo: '', orderAmount: 0, purchaseAmount: 0, paymentAmount: 0, currentProgress: '资料收集', status: '进行中', archiveStatus: '未上传', submitDate: '', acceptanceDate: '', finishDate: '', ownerName: '', remark: '' }
}



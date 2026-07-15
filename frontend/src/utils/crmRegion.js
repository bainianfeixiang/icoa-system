import { useCascaderAreaData } from '@vant/area-data'

export const crmAreaOptions = useCascaderAreaData().map(toElementAreaOption)

export function toElementAreaOption(option) {
  return {
    label: option.text,
    value: option.text,
    children: option.children?.map(toElementAreaOption)
  }
}



export function findCrmRegionPath(region) {
  const raw = String(region || '').trim()
  if (!raw) return []
  const parts = raw.split(/[\/,，、\s]+/).map(item => item.trim()).filter(Boolean)
  if (parts.length >= 3) return parts.slice(0, 3)
  for (const province of crmAreaOptions) {
    if (raw === province.label) return [province.label]
    for (const city of province.children || []) {
      if (raw === city.label) return [province.label, city.label]
      for (const county of city.children || []) {
        if (raw === county.label || raw.endsWith(county.label)) return [province.label, city.label, county.label]
      }
    }
  }
  return parts.length ? parts : [raw]
}



export function crmRegionLabelVariants(label) {
  const raw = String(label || '').trim()
  const short = raw.replace(/(省|市|区|县|自治州|地区|盟|特别行政区)$/u, '')
  return Array.from(new Set([raw, short].filter(item => item.length >= 2)))
}



export function crmAddressIncludes(address, label) {
  return crmRegionLabelVariants(label).some(item => address.includes(item))
}



export function findCrmRegionPathByAddress(address) {
  const raw = String(address || '').replace(/\s+/g, '')
  if (!raw) return []
  let best = { score: 0, path: [] }
  for (const province of crmAreaOptions) {
    const provinceMatched = crmAddressIncludes(raw, province.label)
    const provinceScore = provinceMatched ? 2 : 0
    if (provinceScore > best.score) best = { score: provinceScore, path: [province.label] }
    for (const city of province.children || []) {
      const cityMatched = crmAddressIncludes(raw, city.label)
      const cityScore = provinceScore + (cityMatched ? 3 : 0)
      if (cityScore > best.score) best = { score: cityScore, path: [province.label, city.label] }
      for (const county of city.children || []) {
        if (county.label === '市辖区') continue
        const countyMatched = crmAddressIncludes(raw, county.label)
        const countyScore = cityScore + (countyMatched ? 5 : 0)
        if (countyScore > best.score) best = { score: countyScore, path: [province.label, city.label, county.label] }
      }
    }
  }
  return best.score >= 3 ? best.path : []
}



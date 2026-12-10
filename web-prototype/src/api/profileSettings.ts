import { learningStorageKey } from './learningAccount'
export type ProfileSettings = {
  nickname: string
  learningGoal: string
  avatarImage: string
  dailyTarget: number
  questionCount: number
  difficulty: 'auto' | 'basic' | 'intermediate' | 'advanced'
  weakFirst: boolean
}

const KEY = 'zhixue-profile-settings-v1'
export const DEFAULT_PROFILE: ProfileSettings = {
  nickname: '学习者', learningGoal: '', avatarImage: '', dailyTarget: 10,
  questionCount: 0, difficulty: 'auto', weakFirst: false,
}

export function loadProfileSettings(): ProfileSettings {
  try {
    const value = JSON.parse(localStorage.getItem(learningStorageKey(KEY)) ?? 'null')
    if (!value || typeof value !== 'object') return { ...DEFAULT_PROFILE }
    return {
      nickname: typeof value.nickname === 'string' && value.nickname.trim() ? value.nickname.trim().slice(0, 20) : DEFAULT_PROFILE.nickname,
      learningGoal: typeof value.learningGoal === 'string' ? value.learningGoal.trim().slice(0, 100) : '',
      avatarImage: typeof value.avatarImage === 'string' && value.avatarImage.length <= 100_000
        && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value.avatarImage) ? value.avatarImage : '',
      dailyTarget: [5, 10, 20, 30].includes(value.dailyTarget) ? value.dailyTarget : 10,
      questionCount: [0, 3, 5, 10].includes(value.questionCount) ? value.questionCount : 0,
      difficulty: ['auto', 'basic', 'intermediate', 'advanced'].includes(value.difficulty) ? value.difficulty : 'auto',
      weakFirst: value.weakFirst === true,
    }
  } catch { return { ...DEFAULT_PROFILE } }
}

export function saveProfileSettings(value: ProfileSettings) {
  localStorage.setItem(learningStorageKey(KEY), JSON.stringify(value))
}

export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export async function prepareProfileAvatar(file: File): Promise<string> {
  if (!AVATAR_TYPES.includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
    throw new Error('请选择 8 MB 以内的 JPG、PNG 或 WebP 图片。')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const width = image.naturalWidth
    const height = image.naturalHeight
    const crop = Math.min(width, height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    const context = canvas.getContext('2d')
    if (!context || !crop || width * height > 40_000_000) throw new Error('图片无法处理')
    context.fillStyle = '#fffefa'
    context.fillRect(0, 0, 192, 192)
    context.drawImage(image, (width - crop) / 2, (height - crop) / 2, crop, crop, 0, 0, 192, 192)
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    throw new Error('无法读取这张图片，请更换一张后重试。')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function preferredRequirements(text: string, settings: ProfileSettings, weakPoints: string[]) {
  const additions: string[] = []
  const difficulty = { auto: '', basic: '基础', intermediate: '中等', advanced: '提高' }[settings.difficulty]
  if (difficulty && !/基础|简单|中等|提高|困难|难度/.test(text)) additions.push(`难度侧重${difficulty}。`)
  if ((settings.weakFirst || /薄弱/.test(text)) && weakPoints.length) {
    additions.push(`在资料支持的范围内优先考查这些待巩固知识点：${weakPoints.slice(0, 3).map(point => point.slice(0, 80)).join('、')}。`)
  }
  return [text.trim(), ...additions].filter(Boolean).join('\n')
}

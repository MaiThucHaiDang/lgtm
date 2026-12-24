import type { Chapter, Level } from '../content/schema'

/** Biến phần học của một màn thành trận đánh: mỗi chương là một pha, đủ câu đúng thì qua chương. */
export function lessonLevel(level: Level, basics: Chapter | null): Level {
  const school = basics ? [basics, ...level.school] : level.school
  return {
    ...level,
    school,
    phases: school.map((c) => ({ hp: c.ask ?? c.questions.length, gimmick: 'lesson', title: c.title, pool: c.questions })),
  }
}

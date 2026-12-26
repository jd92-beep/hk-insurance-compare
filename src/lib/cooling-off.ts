/** This context is relevant only beside a currently displayed life-insurance 21-day term. */
export function mentionsLifeCoolingOff(category: string, text: string): boolean {
  return category === 'life' &&
    /冷靜期|cooling[ -]?off/i.test(text) &&
    /(?:21|二十一)\s*(?:個)?\s*(?:曆)?\s*日|21\s*(?:calendar\s*)?days?/i.test(text);
}

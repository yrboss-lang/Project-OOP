/** Тип импорта CSS-файлов для проверки исходников приложения TypeScript. */
declare module '*.css' {
  const css: string;
  export default css;
}

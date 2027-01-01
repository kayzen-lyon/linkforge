// cheerio 1.2.0 (its latest release) needs domutils 3, which has known denial-of-service
// flaws fixed only in 4.1.0. Version 4 dropped these re-exports; nothing else cheerio uses changed.
// Remove this package and the "domutils" override once cheerio depends on domutils >= 4.1.
export * from 'domutils-4';
export { hasChildren, isCDATA, isComment, isDocument, isTag, isText } from 'domhandler';

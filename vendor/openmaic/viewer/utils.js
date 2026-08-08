/** Detect RTL from language directive */
function isRtl(directive) {
    if (!directive)
        return false;
    return /arabic|العربية|عربي|بالعربية|فارسی|اردو/i.test(directive);
}

export { isRtl };

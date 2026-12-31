"""An imperfect filter for adult sites. It judges the address only, not the contents."""

import re

WORDS = re.compile(
    r"porn|xvideo|xnxx|xhamster|hentai|milf|blowjob|creampie|gangbang|bukkake|camgirl|sexcam|livesex|sexshop|"
    r"escort(?!ed)|onlyfans|erotic|erotik|plancul|plan-cul|planbaise|plan-baise|plancougar|plan-cougar|"
    r"(?<![a-z])(xxx|sex|sexe|sexy|nude|nudes|naked|anal|boobs|tits|pussy|slut|bdsm|fetish|putas?|salope|coquine?)(?![a-z])", re.I)


def looks_adult(url):
    return bool(WORDS.search(url.split("?")[0]))

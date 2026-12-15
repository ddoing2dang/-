"""Preserve live Korean tooltips and trait breakpoint effects."""
import html
import re

TOKENS = {
    'Mana': '마나', 'scaleMana': '마나', 'Star': '성', 'goldCoins': '골드',
    'scaleAD': '공격력', 'scaleAP': '주문력', 'scaleAS': '공격 속도',
    'scaleArmor': '방어력', 'scaleMR': '마법 저항력', 'scaleCrit': '치명타 확률',
    'scaleCritMult': '치명타 피해량', 'scaleDA': '피해 증폭', 'scaleDR': '내구력',
    'scaleHealth': '체력', 'scaleSV': '모든 피해 흡혈',
}


def effect_text(value):
    value = html.unescape(value or '')
    value = re.sub(r'<br\s*/?>', '\n', value, flags=re.I)
    value = re.sub(r'<[^>]+>', '', value)
    value = re.sub(r'(%i:[^%]+%)(?=%i:)', r'\1 및 ', value)
    value = re.sub(r'%i:([^%]+)%', lambda m: TOKENS.get(m[1], m[0]), value)
    return value.replace('Ionic Spark', '아이오닉').strip()


def trait_effects(trait):
    description = effect_text(trait.get('desc'))
    effects = {str(k): effect_text(v) for k, v in (trait.get('stats') or {}).items() if isinstance(v, str) and v.strip()}
    # True Damage embeds its A/B side effects in the main description.
    # Duplicate 5-step entries in the source have ambiguous conditions.
    # Keep both as source alternatives instead of guessing which is live.
    if trait['key'] == 'TrueDamage' and 'A면: 승리' in description and 'B면: 패배' in description:
        common, tail = description.split('A면: 승리', 1)
        a, b = tail.split('B면: 패배', 1)
        for step in set(s['min'] for s in trait.get('styles', [])):
            lines = []
            for heading, side in [('A면 (승리)', a), ('B면 (패배)', b)]:
                matches = re.findall(r'^\s*'+str(step)+r'\)\s*(.+)$', side, re.M)
                if matches:
                    lines.append(heading+'\n'+'\n'.join('• '+m for m in matches))
                    if len(matches)>1:
                        lines.append('※ 원문에 같은 단계의 효과가 두 개 있어 추가 조건은 게임에서 확인')
            if lines:
                effects[str(step)] = '\n'.join(lines)
        description = common.strip()
    return {'description': description, 'effects': effects}

"""Shared source-selection rules; aliases never establish vehicle fitment."""
import json,re
from pathlib import Path

PLATFORMS = json.loads((Path(__file__).resolve().parents[1] / 'data/series/catalog-platforms.json').read_text())

def platform_spec(platform):
    try:
        return PLATFORMS[platform]
    except (KeyError, TypeError):
        raise ValueError('Unsupported generation') from None

def model_slug(value):
    if not isinstance(value,str) or not re.fullmatch(r'[A-Za-z0-9]{2,12}',value):
        raise ValueError('Use a BMW model designation without spaces or URL characters')
    return value.lower()

def validate_source_context(context):
    spec = platform_spec(context.get('platform', 'E34'))
    if 'model' in context:model_slug(context['model'])
    year = context.get('modelYear')
    if not isinstance(year, int) or isinstance(year, bool) or not spec['firstYear'] <= year <= spec['lastYear']:
        raise ValueError('Source year is outside the selected generation')
    return spec

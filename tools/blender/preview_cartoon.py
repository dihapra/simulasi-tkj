"""Render the friendly student designs in a separate review scene."""
import runpy
from pathlib import Path

ROOT=Path(r'C:\freelance\smkn1-kualuh')
runpy.run_path(str(ROOT/'tools/blender/preview_humanoid.py'),init_globals={
    'STUDIO_NAME':'Cartoon_Design_v03','ORTHO_SCALE':2.50,
    'OUTPUT_IMAGE':str(ROOT/'output/preview/cartoon-v03.png'),
    'OUTPUT_BLEND':str(ROOT/'assets/it-lab/it_lab_cartoon_v03.blend'),
},run_name='__main__')

"""Nén GLB sau khi xuất. Chạy lẻ: blender --background --python tools/blender/pack.py -- <file.glb>"""
import json
import sys
import numpy as np


def pack(path):
    """Trọng số xương về 8 bit, UV về 16 bit (glTF chuẩn cho phép) để file nhẹ đi khoảng 0,35 MB."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]
    for name, top, dtype, code in (('WEIGHTS_0', 255, np.uint8, 5121), ('TEXCOORD_0', 65535, np.uint16, 5123)):
        for i in {p['attributes'][name] for m in g['meshes'] for p in m['primitives'] if name in p['attributes']}:
            a = g['accessors'][i]
            x = np.frombuffer(views[a['bufferView']], np.float32)
            assert a['componentType'] == 5126 and x.min() >= -1e-4 and x.max() <= 1.0001, name
            views[a['bufferView']] = np.rint(np.clip(x, 0, 1) * top).astype(dtype).tobytes()
            a.update(componentType=code, normalized=True)
            a.pop('min', None), a.pop('max', None)
    out = b''
    for v, b in zip(g['bufferViews'], views):
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    open(path, 'wb').write(raw[:8] + word(28 + len(js) + len(out)) + word(len(js)) + b'JSON' + js + word(len(out)) + b'BIN\0' + out)


if __name__ == '__main__':
    pack(sys.argv[-1])

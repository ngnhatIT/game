"""Nén GLB sau khi xuất, chạy lại trên file đã nén cũng không sao. Chạy lẻ: blender --background --python tools/blender/pack.py -- <file.glb>"""
import json
import sys
import numpy as np


def pack(path):
    """Trọng số xương về 8 bit, UV và góc xoay của động tác về 16 bit (glTF chuẩn cho phép) để file nhẹ đi khoảng 0,4 MB."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]
    for name, top, dtype, code in (('WEIGHTS_0', 255, np.uint8, 5121), ('TEXCOORD_0', 65535, np.uint16, 5123)):
        for i in {p['attributes'][name] for m in g['meshes'] for p in m['primitives'] if name in p['attributes']}:
            a = g['accessors'][i]
            if a['componentType'] != 5126:
                continue
            x = np.frombuffer(views[a['bufferView']], np.float32)
            assert x.min() >= -1e-4 and x.max() <= 1.0001, name
            views[a['bufferView']] = np.rint(np.clip(x, 0, 1) * top).astype(dtype).tobytes()
            a.update(componentType=code, normalized=True)
            a.pop('min', None), a.pop('max', None)
    for i in {m['samplers'][c['sampler']]['output'] for m in g['animations'] for c in m['channels'] if c['target']['path'] == 'rotation'} if 'animations' in g else ():
        a = g['accessors'][i]
        if a['componentType'] == 5126:
            assert a['count'] * 16 == len(views[a['bufferView']]), 'mỗi kênh xoay phải có bufferView riêng'
            views[a['bufferView']] = np.rint(np.frombuffer(views[a['bufferView']], np.float32) * 32767).clip(-32767, 32767).astype(np.int16).tobytes()
            a.update(componentType=5122, normalized=True)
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


def pack_normals(path):
    """Pháp tuyến về 8 bit (KHR_mesh_quantization, three đọc sẵn), bớt 8 byte mỗi đỉnh. Gọi sau pack()."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    normals = {a['bufferView']: a for a in (g['accessors'][p['attributes']['NORMAL']] for m in g['meshes'] for p in m['primitives'])}
    out = b''
    for i, v in enumerate(g['bufferViews']):
        b = data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        a = normals.get(i)
        if a and a['componentType'] == 5126:
            x = np.frombuffer(b, np.float32).reshape(-1, 3)
            assert len(x) == a['count'], 'pháp tuyến phải có bufferView riêng'
            q = np.zeros((len(x), 4), np.int8)  # byte thứ tư là đệm cho chẵn 4
            q[:, :3] = np.rint(np.clip(x, -1, 1) * 127)
            b, v['byteStride'] = q.tobytes(), 4
            a.update(componentType=5120, normalized=True)
            a.pop('min', None), a.pop('max', None)
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    for k in ('extensionsUsed', 'extensionsRequired'):
        g[k] = sorted({*g.get(k, ()), 'KHR_mesh_quantization'})
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    open(path, 'wb').write(raw[:8] + word(28 + len(js) + len(out)) + word(len(js)) + b'JSON' + js + word(len(out)) + b'BIN\0' + out)


if __name__ == '__main__':
    pack(sys.argv[-1])

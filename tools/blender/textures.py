"""把烘焙结果转成 WebP：底色 sRGB、(AO,粗糙,金属)、法线。每张四档：_x 4096（只有近景要看的图集）、2048、_m 1024 给手机、_s 512 先上场"""
import bpy, sys, os, numpy as np
def save(a, path, q):
    h, w = a.shape[:2]; im = bpy.data.images.new('x', w, h, alpha=False, is_data=True); p = np.ones((h, w, 4), np.float32); p[..., :3] = np.clip(a, 0, 1); im.pixels.foreach_set(p.ravel()); im.file_format = 'WEBP'; im.save(filepath=path, quality=q); bpy.data.images.remove(im); return os.path.getsize(path)
def half(a, n):
    while a.shape[0] > n: a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    return a
def convert(src, dst, atlases, hi=2048, lo=512):
    tot = {'x': 0, 'hi': 0, 'mid': 0, 'lo': 0}
    for at in atlases:
        for ps, qh, ql in (('base', 78, 70), ('orm', 76, 68), ('nrm', 82, 74)):
            a = np.load(f'{src}/{at}_{ps}.npy').astype(np.float32)
            for tag, n, q in (('x', 4096, qh - 6), ('hi', hi, qh), ('mid', 1024, qh), ('lo', lo, ql)):
                if tag == 'x' and (a.shape[0] <= hi or ps == 'orm'): continue
                b = half(a, n)
                if ps == 'base': b = np.where(b <= .0031308, b * 12.92, 1.055 * np.maximum(b, 1e-6) ** (1 / 2.4) - .055)
                elif ps == 'nrm': v = b * 2 - 1; b = v / np.maximum(1e-6, np.linalg.norm(v, axis=2))[..., None] * .5 + .5
                tot[tag] += save(b, f'{dst[at]}/{at}_{ps}{dict(x="_x", hi="", mid="_m", lo="_s")[tag]}.webp', q)
    print({k: f'{v / 1e6:.2f} MB' for k, v in tot.items()})

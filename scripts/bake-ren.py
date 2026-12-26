"""Bake Ren's exposed skin from CC0 MakeHuman data; see docs/characters/ren.md.

    python3 scripts/bake-ren.py path/to/mpfb2 path/to/makehuman_system_assets_cc0.zip

Only the output is needed to play. No Blender, Python, network or model loader at runtime.
"""

import base64
from io import BytesIO
import json
from pathlib import Path
import sys
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector

data = Path(sys.argv[1]) / 'src/mpfb/data'
pack = ZipFile(sys.argv[2])
output = Path(__file__).resolve().parents[1] / 'src/game/characters/ren/ren.mesh.json'


def obj(text, body=False):
    v, uv, faces, tex, groups = [], [], [], [], {}
    group = ''
    for line in text.splitlines():
        if line.startswith('v '):
            v.append(list(map(float, line.split()[1:])))
        elif line.startswith('vt '):
            uv.append(list(map(float, line.split()[1:3])))
        elif line.startswith('g '):
            group = line.split()[1]
        elif line.startswith('f '):
            corners = [f.split('/') for f in line.split()[1:]]
            verts = [int(f[0])-1 for f in corners]
            groups.setdefault(group, set()).update(verts)
            if not body or group == 'body':
                faces.append(verts)
                tex.append([int(f[1])-1 for f in corners])
    return np.array(v), np.array(uv), np.array(faces), np.array(tex), groups


base, uvs, quads, tex_quads, groups = obj((data / '3dobjs/base.obj').read_text(), True)


def morph(name, amount, into=base):
    delta = np.loadtxt(data / ('targets/' + name + '.target.gz'))
    into[delta[:, 0].astype(int)] += amount * delta[:, 1:]


# Individual physique, face and resting expression. The joint helpers morph with the skin.
for shape, mix in [('asian', .87), ('caucasian', .13)]:
    morph(f'macrodetails/{shape}-male-young', mix * .88)
    morph(f'macrodetails/{shape}-male-old', mix * .12)
morph('macrodetails/universal-male-young-maxmuscle-averageweight', .95)
morph('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions', .35)
morph('torso/torso-vshape-incr', .32)
morph('torso/torso-muscle-pectoral-incr', .30)
morph('neck/neck-scale-horiz-incr', .25)
morph('neck/neck-scale-vert-decr', .15)
morph('head/head-rectangular', .16)
morph('head/head-fat-decr', .20)
morph('chin/chin-width-incr', .34)
morph('chin/chin-bones-incr', .27)
morph('chin/chin-prominent-incr', .20)
morph('mouth/mouth-angles-down', .22)
morph('mouth/mouth-lowerlip-height-decr', .25)
morph('nose/nose-scale-depth-incr', .22)
morph('eyebrows/eyebrows-trans-forward', .32)
blink = np.zeros_like(base)
for side in ['left', 'right']:
    s = side[0]
    morph(f'arms/{s}-upperarm-shoulder-muscle-incr', .44)
    morph(f'arms/{s}-upperarm-muscle-incr', .56)
    morph(f'arms/{s}-lowerarm-muscle-incr', .48)
    morph(f'cheek/{s}-cheek-bones-incr', .33)
    morph(f'cheek/{s}-cheek-volume-decr', .18)
    morph(f'expression/units/asian/eyebrows-{side}-down', .66)
    morph(f'expression/units/asian/eyebrows-{side}-extern-up', .24)
    morph(f'expression/units/asian/eye-{side}-slit', .055)
    morph(f'expression/units/asian/eye-{side}-closure', .95, blink)

feet = base[list(groups['body']), 1]
scale = 1.847 / np.ptp(feet)
base[:, 1] -= feet.min() - .018 / scale
base *= scale
blink *= scale
helpers = {name[6:]: base[list(g)].mean(0) for name, g in groups.items() if name.startswith('joint-')}

# Scale the palm and all of its landmarks together. Keep the actual wrist pivot.
for s in ['l', 'r']:
    wrist = helpers[s+'-hand']
    mask = (np.linalg.norm(base-wrist, axis=1) < .28) & (base[:, 2] > wrist[2])
    base[mask] = wrist + (base[mask]-wrist)*.94
helpers = {name[6:]: base[list(g)].mean(0) for name, g in groups.items() if name.startswith('joint-')}

joints = {
    'hips': helpers['pelvis'], 'spine': [0, 1.135, 0], 'chest': [0, 1.33, 0],
    'neck': helpers['neck'], 'head': helpers['head'], 'jaw': helpers['mouth'],
    'clavL': helpers['l-clavicle'], 'uarmL': helpers['l-shoulder'],
    'farmL': helpers['l-elbow'], 'handL': helpers['l-hand'],
    'twistL': (helpers['l-hand'] + helpers['l-elbow'])/2,
    'thighL': helpers['l-upper-leg'], 'shinL': helpers['l-knee'], 'footL': helpers['l-ankle'],
    'eyeL': helpers['l-eye'],
}
digits = ['thumb', 'index', 'middle', 'ring', 'pinky']
for i, name in enumerate(digits):
    if i:
        joints[name+'PalmL'] = helpers['l-hand-3' if i < 3 else 'l-hand-2']
    for j, segment in enumerate(['1', '2', '3', 'Tip']):
        joints[name+segment+'L'] = helpers[f'l-finger-{i+1}-{j+1}']


def translate_bone(b):
    side = b[-1] if b[-2] == '.' else ''
    name = b.partition('.')[0]
    if name.startswith('metacarpal'):
        return digits[int(name[-1])] + 'Palm' + side
    if name.startswith('finger'):
        return digits[int(name[6])-1] + name[-1] + side
    if name.startswith('neck'):
        return 'neck'
    if name.startswith(('spine', 'breast')):
        return 'chest'
    if name in ('jaw', 'special04', 'oris01', 'oris02', 'oris06', 'oris07'):
        return 'jaw'
    mapping = {'lowerarm01': 'farm', 'lowerarm02': 'twist', 'wrist': 'hand',
               'upperarm01': 'uarm', 'upperarm02': 'uarm', 'clavicle': 'clav', 'shoulder01': 'clav'}
    return mapping[name] + side if name in mapping else 'head'


names = ['chest', 'neck', 'head', 'jaw']
for side in ['L', 'R']:
    names += [n[:-1]+side for n in joints if n.endswith('L') and not n.endswith('TipL')]
weights = np.zeros((len(base), len(names)), np.float32)
for bone, pairs in json.loads((data / 'rigs/standard/weights.default.json').read_text())['weights'].items():
    if not pairs:
        continue
    indices, values = np.array(pairs).T
    weights[indices.astype(int), names.index(translate_bone(bone))] += values


def subdivide(vertices, faces):
    """One Catmull-Clark step on the continuous surface, before UV seams are split."""
    count = len(vertices)
    mid = vertices[faces].mean(1)
    edges = np.stack((faces, np.roll(faces, -1, 1)), 2).reshape(-1, 2)
    pairs, group, counts = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True, return_counts=True)
    group = group.ravel()
    mean = (vertices[pairs[:, 0]] + vertices[pairs[:, 1]]) / 2
    extra = np.zeros_like(mean)
    np.add.at(extra, group, np.repeat(mid, 4, axis=0))
    interior = counts == 2
    extra[interior] = (extra[interior] + 2 * mean[interior]) / 4
    extra[~interior] = mean[~interior]
    acc = np.zeros_like(vertices)
    np.add.at(acc, edges[:, 0], np.repeat(mid, 4, axis=0) + 2 * mean[group])
    n = np.bincount(edges[:, 0], minlength=count).reshape(-1, 1).clip(min=1)
    v = (acc / n + (n-3)*vertices) / n
    v[pairs[~interior]] = vertices[pairs[~interior]]
    next_edge = group.reshape(-1, 4)+count
    center = np.broadcast_to(np.arange(len(mid))[:, None]+count+len(pairs), faces.shape)
    faces = np.stack((faces, next_edge, center, np.roll(next_edge, 1, 1)), 2).reshape(-1, 4)
    return np.vstack((v, extra, mid)), faces


def split_seams(vertices, faces, uv, ft):
    flat, unique = np.unique(np.stack([faces.ravel(), ft.ravel()], 1), axis=0, return_inverse=True)
    tris = unique.reshape(-1, 4)[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)
    return vertices[flat[:, 0]], uv[flat[:, 1]], tris


def ambient(mesh):
    # Fixed cosine distribution for repeatable contact shadows under the nose, chin and fingers.
    ray = RayMeshIntersector(mesh)
    n = np.asarray(mesh.vertex_normals)
    t = np.cross(n, np.where(np.abs(n[:, 1:2]) > .9, [1, 0, 0], [0, 1, 0]))
    t /= np.maximum(1e-6, np.linalg.norm(t, axis=1, keepdims=True))
    b = np.cross(n, t)
    origin = mesh.vertices + n*.00018
    hits = np.zeros(len(n))
    samples = 48
    for i in range(samples):
        r, a = np.sqrt((i+.5)/samples), 2.39996323*i
        direction = n*np.sqrt(1-r*r) + r*(t*np.cos(a)+b*np.sin(a))
        hits += ray.intersects_any(origin, direction)
    ao = 1 - hits/samples
    adj = mesh.edges
    nearby = np.bincount(adj[:, 0], ao[adj[:, 1]]) / np.bincount(adj[:, 0]).clip(min=1)
    ao = (ao + nearby)/2
    return np.clip(.15 + .85*ao**1.45, .15, 1)


def encode(array, dtype):
    return base64.b64encode(array.astype(dtype).tobytes()).decode()


def geometry(v, uv, indices):
    # Quantization step 33 micrometres. Normals are shared across UV boundaries.
    bone_weights = v[:, 6:6+len(names)].clip(min=0)
    bone_ids = np.argsort(-bone_weights, axis=1)[:, :4]
    w = np.take_along_axis(bone_weights, bone_ids, 1)
    assert np.all(w.sum(1) > 0)
    w = np.rint(w / w.sum(1)[:, None] * 255)
    w[:, 0] += 255-w.sum(1)
    assert len(v) < 65536 and np.max(np.abs(v[:, :3]-[0, 1, 0])) < 1.09
    normals = np.rint(v[:, 3:6]*127)
    blink = v[:, -4:-1]
    lid = np.where(np.linalg.norm(blink, axis=1) > 1e-5)[0]
    return dict(position=encode(np.rint((v[:, :3]-[0, 1, 0])*30000), '<i2'),
                normal=encode(normals, 'i1'), uv=encode(np.rint(uv.clip(0, 1)*65535), '<u2'),
                joints=encode(bone_ids, 'u1'), weights=encode(w, 'u1'),
                occlusion=encode(np.rint(v[:, -1]*255), 'u1'), indices=encode(indices, '<u2'),
                lids=np.c_[lid, np.rint(blink[lid]*100000)].astype(int).tolist())


def image(im, quality=90):
    f = BytesIO()
    im.save(f, format='WEBP', quality=quality, method=5)
    return 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()


def skin_map():
    def skin(age):
        file = next(f for f in pack.namelist() if f.startswith('skins/'+age+'_asian_male/') and f.endswith('.png'))
        return Image.open(pack.open(file)).convert('RGB')
    diffuse = Image.blend(skin('young'), skin('middleage'), .55)
    diffuse = ImageEnhance.Contrast(diffuse).enhance(1.22).filter(ImageFilter.UnsharpMask(1.3, 95, 2))
    # Exclude every unused region of the source atlas, padding only for mip filtering.
    mask = Image.new('L', diffuse.size)
    draw = ImageDraw.Draw(mask)
    points = np.rint(uvs * [diffuse.width, -diffuse.height] + [0, diffuse.height]).astype(int)
    for q in tex_quads[keep]:
        draw.polygon([tuple(p) for p in points[q]], fill=255)
    diffuse.paste((188, 128, 96), mask=mask.filter(ImageFilter.MaxFilter(11)).point(lambda i: 255-i))
    return image(diffuse, 94)


def hand_lines():
    """Fine creases in anatomical palm coordinates (mm), independent of atlas resolution."""
    rng = np.random.default_rng(9517)
    im = Image.new('L', (1024, 1280))
    draw = ImageDraw.Draw(im)

    def crease(points, intensity, radius):
        path = np.column_stack([np.interp(np.linspace(0,1,100), np.linspace(0,1,len(points)), row)
                                for row in zip(*points)])
        for _ in range(6):
            path[1:-1] = (path[:-2]+path[2:]+path[1:-1]*2)*.25
        path = (path * [6.4, -6.4] + [409.6, 1280]) + rng.normal(0, .5, path.shape)
        for t in range(len(path)-1):
            a = np.sin(t/len(path)*np.pi)**.38
            draw.line([tuple(path[t]),tuple(path[t+1])], int(a*intensity), max(1,round(radius*a*6.4)))

    for x,y in [(-42,118),(-48,132),(-20,135),(-24,160),(6,146),(6,174),(43,136),(47,158),(75,75)]:
        for k in (-1.7,0,1.55):
            crease([(x-10,y+k),(x-5,y+k+.7),(x+4,y+k-.3),(x+11,y+k+.2)],190 if not k else 95,.62)
    for x,y in [(-35,97),(-13,106),(10,112),(38,111)]:
        crease([(x-11,y),(x,y-2),(x+9,y+1)],160,1.1)
    for points in [
        [(-48,78),(-29,78),(-11,80),(5,86),(15,92),(22,101)],
        [(45,87),(30,85),(10,75),(-8,67),(-28,58),(-40,48)],
        [(44,89),(25,81),(15,74),(4,58),(-1,34),(3,22),(17,7)],
        [(1,13),(-3,42),(-1,65),(-7,86)], [(-26,6),(4,4),(25,7)],
        [(-38,89),(-28,84),(-13,82),(7,81)], [(32,72),(28,57),(23,43)],
    ]:
        crease(points, 160, .97)
        crease([(x+1, y-1.7) for x,y in points], 76, .55)
    for _ in range(140):
        p = rng.uniform([-42,12],[41,115])
        delta = rng.uniform([-14,-13],[16,13])
        crease([p, p+delta*.5+1, p+delta], rng.integers(26,67),.37)
    soft = im.filter(ImageFilter.GaussianBlur(6))
    return image(Image.blend(im.filter(ImageFilter.GaussianBlur(1)),soft,.38).convert('RGB'),93)


def proxy(path, texture, size, bone, alpha=False):
    """Fit a MakeHuman detail to the shaped face via its barycentric landmarks."""
    _, uv, faces, ft, _ = obj(pack.read(path+'.obj').decode())
    header, entries = pack.read(path+'.mhclo').decode().split('verts 0\n', 1)
    # The header's y_scale/z_scale labels are Blender axes, while the data is Y-up OBJ.
    axes = np.zeros(3)
    for row in header.splitlines():
        if '_scale ' in row:
            name, i, j, length = row.split()
            a = 'xzy'.index(name[0])
            axes[a] = abs(base[int(i), a]-base[int(j), a])/float(length)
    rows = np.array([line.split() for line in entries.splitlines() if len(line.split()) == 9], float)
    idx = rows[:, :3].astype(int)
    p = (base[idx]*rows[:, 3:6, None]).sum(1) + rows[:, 6:9]*axes
    blink_delta = (blink[idx]*rows[:, 3:6, None]).sum(1)
    assert faces.max() < len(p)
    w = np.zeros((len(p), len(names)))
    if bone == 'eyes':
        w[p[:, 0] > 0, names.index('eyeL')] = 1
        w[p[:, 0] <= 0, names.index('eyeR')] = 1
    elif bone == 'teeth':
        upper = np.isin(idx[:, 0], list(groups['helper-upper-teeth']))
        w[upper, names.index('head')] = 1
        w[~upper, names.index('jaw')] = 1
    else:
        w[:, names.index('head')] = 1
    normal = trimesh.Trimesh(p, faces, process=False).vertex_normals
    v = np.c_[p, normal, w, blink_delta, np.ones(len(p))]
    mesh = geometry(*split_seams(v, faces, uv, ft))
    im = Image.open(pack.open(texture)).convert('RGBA' if alpha else 'RGB')
    if bone == 'eyes':
        im = ImageEnhance.Brightness(im).enhance(1.23)
        draw = ImageDraw.Draw(im)
        for x,y in [(724,300),(300,724)]:
            draw.ellipse((x-33,y-28,x-17,y-12),fill=(246,237,212,255))
            draw.ellipse((x+31,y+24,x+38,y+31),fill=(169,145,116,255))
    mesh['map'] = image(im.resize((size, size), Image.Resampling.LANCZOS))
    return mesh


# Do not render any armature helpers, abdomen, pelvis, or limbs under the trousers.
# This also prevents hidden geometry breaking through the gi when the spine twists.
x, y, z = base[quads].mean(1).T
keep = (y > 1.345) | (np.abs(x) > .275) | ((y > 1.28) & (np.abs(x) > .217))
v, faces = subdivide(np.c_[base, weights, blink], quads[keep])
uv, ft = subdivide(uvs, tex_quads[keep])
used, remap = np.unique(faces, return_inverse=True)
faces = remap.reshape(-1, 4)
v = v[used]
mesh = trimesh.Trimesh(v[:, :3], faces, process=False)
surface = np.c_[v[:, :3], mesh.vertex_normals, v[:, 3:], ambient(mesh)]
skin = geometry(*split_seams(surface, faces, uv, ft))
skin['map'] = skin_map()
result = dict(bind={k: np.round(v, 6).tolist() for k, v in joints.items()}, bones=names, skin=skin, palm=hand_lines(),
              eyes=proxy('eyes/high-poly/high-poly', 'eyes/materials/brown_eye.png', 512, 'eyes', True),
              brows=proxy('eyebrows/eyebrow012/eyebrow012', 'eyebrows/eyebrow012/eyebrow012.png', 512, 'head', True),
              teeth=proxy('teeth/teeth_base/teeth_base', 'teeth/teeth_base/teeth.png', 512, 'teeth'))
output.write_text(json.dumps(result, separators=(',', ':')) + '\n')
print(result['bind'])
print(f'{len(v)} skin vertices, {len(faces)*2} triangles, {output.stat().st_size} bytes')
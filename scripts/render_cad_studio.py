import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if '--' in argv:
        argv = argv[argv.index('--') + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser(description='Render the Reuleaux CAD studio documentation image.')
    parser.add_argument('--output', default='docs/render_reuleaux_cad.png')
    parser.add_argument('--width', type=int, default=1600)
    parser.add_argument('--height', type=int, default=1000)
    return parser.parse_args(argv)


def srgb_channel(value):
    value = value / 255.0
    if value <= 0.04045:
        return value / 12.92
    return ((value + 0.055) / 1.055) ** 2.4


def color(hex_value):
    hex_value = hex_value.lstrip('#')
    rgb = [srgb_channel(int(hex_value[index:index + 2], 16)) for index in (0, 2, 4)]
    return (*rgb, 1.0)


def material(name, hex_value, roughness=0.48, metallic=0.0, specular=0.12):
    mat = bpy.data.materials.new(name)
    rgba = color(hex_value)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Specular IOR Level'].default_value = specular
    bsdf.inputs['Coat Weight'].default_value = 0.0
    return mat


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def import_stl(path, name):
    before = {obj.name for obj in bpy.context.scene.objects}
    bpy.ops.wm.stl_import(
        filepath=str(path),
        global_scale=0.001,
        use_scene_unit=False,
        use_mesh_validate=True,
    )
    imported = [obj for obj in bpy.context.scene.objects if obj.name not in before]
    if len(imported) != 1:
        raise RuntimeError(f'{path} imported {len(imported)} objects, expected 1')
    obj = imported[0]
    obj.name = name
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return obj


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def finish_part(obj, mat, location, z_rotation_degrees):
    assign_material(obj, mat)
    obj.location = location
    obj.rotation_euler = (0.0, 0.0, math.radians(z_rotation_degrees))
    bevel = obj.modifiers.new('CAD edge highlight bevel', 'BEVEL')
    bevel.width = 0.00028
    bevel.segments = 2
    bevel.limit_method = 'ANGLE'
    bevel.angle_limit = math.radians(24.0)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle()
    obj.select_set(False)


def add_text(body, location, size, mat, name):
    curve = bpy.data.curves.new(f'{name} curve', 'FONT')
    curve.body = body
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.size = size
    curve.extrude = 0.0
    curve.bevel_depth = 0.0
    curve.space_character = 1.05
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    assign_material(obj, mat)
    return obj


def add_area_light(name, location, target, energy, size, hex_value):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.shape = 'DISK'
    data.size = size
    data.color = color(hex_value)[:3]
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    return obj


def world_bbox(obj):
    bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return {
        'min': [round(min(point[i] for point in points), 5) for i in range(3)],
        'max': [round(max(point[i] for point in points), 5) for i in range(3)],
    }


def main():
    args = parse_args()
    root = Path(__file__).resolve().parents[1]
    output = Path(args.output)
    if not output.is_absolute():
        output = root / output
    output.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for datablocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for datablock in list(datablocks):
            if datablock.users == 0:
                datablocks.remove(datablock)

    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.film_transparent = False
    scene.render.filepath = str(output)
    scene.render.use_file_extension = True
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass

    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = color('dfe8f0')
    background.inputs['Strength'].default_value = 0.10

    materials = {
        'triangle': material('Triangle roller teal', '057684', 0.70, specular=0.0),
        'pentagon': material('Pentagon roller amber', 'b8551d', 0.70, specular=0.0),
        'tray': material('Rolling tray warm gray', '596158', 0.76, specular=0.0),
        'frame': material('Square frame navy', '1c3655', 0.68, specular=0.0),
        'floor': material('Studio surface', 'c2cdd8', 0.92, specular=0.025),
        'label': material('Label ink', '06111f', 0.86, specular=0.0),
        'disclaimer': material('Disclaimer ink', '8f241a', 0.82, specular=0.0),
    }

    parts = {
        'triangle': import_stl(root / 'dist' / 'triangleRoller.stl', 'Triangle roller'),
        'pentagon': import_stl(root / 'dist' / 'pentagonRoller.stl', 'Pentagon roller'),
        'tray': import_stl(root / 'dist' / 'rollingTray.stl', 'Parallel rail rolling tray'),
        'frame': import_stl(root / 'dist' / 'squarePocketFrame.stl', 'Square pocket frame'),
    }

    finish_part(parts['triangle'], materials['triangle'], (-0.065, -0.052, 0.0), -11.0)
    finish_part(parts['pentagon'], materials['pentagon'], (0.014, -0.055, 0.0), 13.0)
    finish_part(parts['tray'], materials['tray'], (-0.046, 0.055, 0.0), -7.0)
    finish_part(parts['frame'], materials['frame'], (0.090, -0.005, 0.0), 6.0)

    floor_mesh = bpy.data.meshes.new('Studio floor mesh')
    half_x = 0.32
    half_y = 0.27
    floor_mesh.from_pydata(
        [(-half_x, -half_y, -0.0004), (half_x, -half_y, -0.0004), (half_x, half_y, -0.0004), (-half_x, half_y, -0.0004)],
        [],
        [(0, 1, 2, 3)],
    )
    floor_mesh.update()
    floor = bpy.data.objects.new('Studio floor', floor_mesh)
    bpy.context.collection.objects.link(floor)
    assign_material(floor, materials['floor'])

    add_text('REULEAUX TRIANGLE ROLLER', (-0.066, -0.095, 0.0008), 0.0047, materials['label'], 'Triangle label')
    add_text('REULEAUX PENTAGON ROLLER', (0.016, -0.096, 0.0008), 0.0045, materials['label'], 'Pentagon label')
    add_text('PARALLEL-RAIL ROLLING TRAY', (-0.046, 0.004, 0.0008), 0.0046, materials['label'], 'Tray label')
    add_text('SQUARE-POCKET FRAME', (0.090, -0.061, 0.0008), 0.0043, materials['label'], 'Frame label')
    add_text('CAD RENDER - NOT A PRINTED PART PHOTO', (0.0, -0.114, 0.0009), 0.0054, materials['disclaimer'], 'CAD render disclaimer')

    camera_data = bpy.data.cameras.new('Studio camera')
    camera = bpy.data.objects.new('Studio camera', camera_data)
    bpy.context.collection.objects.link(camera)
    camera.location = (0.0, -0.315, 0.255)
    camera_data.lens = 43.0
    camera_data.sensor_width = 36.0
    look_at(camera, (0.0, -0.006, 0.0))
    scene.camera = camera

    add_area_light('Large soft key', (-0.22, 0.10, 0.31), (0.0, 0.0, 0.0), 10.5, 0.30, 'ffffff')
    add_area_light('Cool fill', (0.20, -0.13, 0.20), (0.02, -0.01, 0.0), 4.5, 0.24, 'dbeafe')
    add_area_light('Rear rim', (-0.02, 0.23, 0.27), (0.0, 0.03, 0.0), 6.5, 0.20, 'fff4de')

    bpy.context.view_layer.update()
    summary = {name: world_bbox(obj) for name, obj in parts.items()}
    print('CAD_STUDIO_LAYOUT ' + json.dumps(summary, sort_keys=True))

    bpy.ops.render.render(write_still=True)
    print('CAD_STUDIO_RENDERED ' + str(output))


if __name__ == '__main__':
    main()

import * as Cesium from "cesium";

/**
 * 获取场景中所有3DTileset对象
 * @param viewer Cesium.Viewer实例
 * @returns Cesium.Cesium3DTileset数组
 */
const getAll3DTilesets = (viewer: Cesium.Viewer): Cesium.Cesium3DTileset[] => {
    const tilesets: Cesium.Cesium3DTileset[] = [];

    // 遍历场景中的所有图元
    for (let i = 0; i < viewer.scene.primitives.length; i++) {
        const primitive = viewer.scene.primitives.get(i);
        if (primitive instanceof Cesium.Cesium3DTileset) {
            tilesets.push(primitive);
        }
    }

    return tilesets;
}


export { getAll3DTilesets }
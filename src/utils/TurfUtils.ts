import { polygon } from '@turf/helpers';
import * as Cesium from "cesium";

/**
 * 将Cesium Cartesian3数组转换为Turf多边形
 * @param cartesians Cesium.Cartesian3[] 多边形顶点数组
 * @returns Turf Polygon Feature
 */
const Cartesian3ToTurfPolygon = (cartesians: Cesium.Cartesian3[]) => {
    // 转换为经纬度二维数组
    const degreesArray = cartesians.map(cart => {
        const cartographic = Cesium.Cartographic.fromCartesian(cart);
        return [
            Cesium.Math.toDegrees(cartographic.longitude),
            Cesium.Math.toDegrees(cartographic.latitude)
        ] as [number, number];
    });

    // 确保多边形闭合（首尾点相同）
    if (degreesArray.length > 0 &&
        (degreesArray[0][0] !== degreesArray[degreesArray.length - 1][0] ||
            degreesArray[0][1] !== degreesArray[degreesArray.length - 1][1])) {
        degreesArray.push([...degreesArray[0]]);
    }

    return polygon([degreesArray]);
}


/**
 * 将Cesium Cartesian3数组转换为Turf多边形
 * @param cartesians Cesium.Cartesian3[] 多边形顶点数组
 * @returns Turf Polygon Feature
 */
const CartographicToTurfPolygon = (cartographics: Cesium.Cartographic[]) => {
    // 转换为经纬度二维数组
    const degreesArray = cartographics.map(cart => {
        return [
            Cesium.Math.toDegrees(cart.longitude),
            Cesium.Math.toDegrees(cart.latitude)
        ] as [number, number];
    });

    // 确保多边形闭合（首尾点相同）
    if (degreesArray.length > 0 &&
        (degreesArray[0][0] !== degreesArray[degreesArray.length - 1][0] ||
            degreesArray[0][1] !== degreesArray[degreesArray.length - 1][1])) {
        degreesArray.push([...degreesArray[0]]);
    }

    return polygon([degreesArray]);
}


const getTilesetProjectionPolygon = (tileset: Cesium.Cesium3DTileset) => {
    // 方法1：使用包围球近似（简单快速）
    const boundingSphere = tileset.boundingSphere;
    const center = Cesium.Cartographic.fromCartesian(boundingSphere.center);
    const radius = boundingSphere.radius / Cesium.Ellipsoid.WGS84.maximumRadius;

    // 创建圆形近似多边形（16边）
    const points:Cesium.Cartographic[]=[];
    for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const lng = Cesium.Math.toDegrees(center.longitude + radius * Math.cos(angle));
        const lat = Cesium.Math.toDegrees(center.latitude + radius * Math.sin(angle));
        points.push(Cesium.Cartographic.fromDegrees(lng, lat));
    }
    return points;
}



export { Cartesian3ToTurfPolygon, CartographicToTurfPolygon, getTilesetProjectionPolygon }
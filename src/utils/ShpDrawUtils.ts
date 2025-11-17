// import shp from 'shpjs';
import * as Cesium from 'cesium';

/**
 * 创建一个体块的配置选项
 * @interface BuildingOption
 * @property {string} [id] - 唯一标识符
 * @property {number} height - 高度
 * @property {number} [floor] - 楼层数
 * @property {string} [facadeTex] - 外立面纹理
 * * @property {number} [facadeURepeat] - 外立面材质纹理的U轴重复次数
 * @property {string} [rooftopTex] - 屋顶纹理
 * @property {number} [rooftopVRepeat] - 屋顶材质纹理的V轴重复次数
 * @property {number} [rooftopURepeat] - 屋顶材质纹理的U轴重复次数
 * @property {number} [color] - 颜色
 * @property {number} [elevation] - 底部高层
 * @property {Cesium.ShadowMode} [shawdow] - 阴影模式
 * @property {number} [lineWidth] - 线宽
 **/
export interface BuildingOption {
    id?: string;
    height?: number;
    floor?: number;
    facadeTex?: string;
    facadeURepeat?: number;
    rooftopTex?: string;
    rooftopURepeat?: number;
    rooftopVRepeat?: number;
    color?: Cesium.Color;
    elevation?: number;
    shawdow?: Cesium.ShadowMode;
    lineWidth?: number;
    properties?: any;
}

export const enum PrimitiveCollectionType {
    Collection,
    Single,
    Group,
    MultiGroup,
}

//判断是否是一个体块的
export interface ExPrimitiveCollection extends Cesium.PrimitiveCollection {
    id?: string;
    type?: PrimitiveCollectionType;
    center?: Cesium.Cartesian3;
    options?: any;
}


export class ShpDrawUtils {

    _defaultColor = Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1);
    constructor(defaultColor?: Cesium.Color) {

        if (defaultColor) {
            this._defaultColor = defaultColor;
        }
    }

    /**
    * 加载SHP文件并转换为GeoJSON
    * @param {string|File} shpFile - SHP文件路径或File对象
    * @param {Object} options - 配置选项
    * @returns {Promise<Object>} GeoJSON数据
    */
    // static loadSHPToGeoJSON = async (shpFile: string, options = {}) => {
    //     try {
    //         console.log('开始加载SHP文件...');

    //         // 使用shpjs库解析SHP文件
    //         const geoJson = await shp(shpFile);
    //         console.log('SHP文件解析成功:', geoJson);

    //         return geoJson;
    //     } catch (error) {
    //         console.error('SHP文件加载失败:', error);
    //         throw error;
    //     }
    // }


    /**
 * 根据GeoJSON几何类型创建对应的Primitive
 * @param {Object} geometry - GeoJSON几何对象
 * @param {Object} option - 创建Primitive的选项
 * @returns {Cesium.PrimitiveCollection} -如果是Polygon对象就是一个PrimitiveCollection,如果是MultiPolygon对象就是一个PrimitiveCollection（里面存的是PrimitiveCollection）
 */
    createPrimitiveFromGeoJSON = (geometry: any, option: BuildingOption): ExPrimitiveCollection | null => {
        const { type, coordinates } = geometry;
        option.id = option.id || this.generateId();
        switch (type) {
            case 'Polygon':
                return this.createPolygonPrimitive(coordinates, option);
            case 'MultiPolygon':
                return this.createMultiPolygonPrimitive(coordinates, option);
            case 'LineString':
                return this.createLineStringPrimitive(coordinates, option);
            case "MultiLineString":
                return this.createMultiLineStringPrimitive(coordinates, option);
            default:
                console.warn('未知的几何类型:', type);
                return null;
        }

    }

    createLineStringPrimitive = (coordinates: Array<Array<any>>, option: BuildingOption) => {
        // 将GeoJSON坐标转换为Cesium Cartesian3数组
        const positions = this.convertCoordinatesToCartesian3(coordinates);

        var polylineGeometryInst = new Cesium.GeometryInstance({
            geometry: new Cesium.PolylineGeometry({
                positions: positions,
                width: 10.0,
            }),
        });
        //定义外观
        var polylineAppearance = new Cesium.PolylineMaterialAppearance({
            material: Cesium.Material.fromType("Color", {
                color: option.color ?? this._defaultColor,
            }),
        });

        //创建Primitive
        var polyline: any = new Cesium.Primitive({
            geometryInstances: polylineGeometryInst,
            appearance: polylineAppearance,
        });

        //挂载数据
        polyline.options = option

        const pCollection: ExPrimitiveCollection = new Cesium.PrimitiveCollection()
        pCollection.add(polyline)
        pCollection.type = PrimitiveCollectionType.Single
        pCollection.center = this.calcCenter(positions)
        pCollection.options = option

        return pCollection;
    }

    createMultiLineStringPrimitive = (coordinates: Array<Array<Array<any>>>, option: BuildingOption) => {
        // 将GeoJSON坐标转换为Cesium Cartesian3数组
        const primitiveCollection: ExPrimitiveCollection = new Cesium.PrimitiveCollection();
        const centers: Cesium.Cartesian3[] = []
        coordinates.forEach((lineString, index) => {
            option.id = `${option.id || 'multipolygon'}-${index}`
            const linePrimitive = this.createLineStringPrimitive(
                lineString,
                option
            );
            if (linePrimitive) {
                primitiveCollection.add(linePrimitive.get(0));
                centers.push(linePrimitive.center ?? Cesium.Cartesian3.ZERO)
            }
        });
        primitiveCollection.type = PrimitiveCollectionType.Group
        primitiveCollection.center = this.calcCenter(centers)
        primitiveCollection.options = option
        return primitiveCollection;
    }

    /**
     * 创建Polygon Primitive
     * @param {Array} coordinates - 坐标数组
     * @param {Object} option - 创建Primitive的选项
     * @returns {Cesium.Primitive}
     */
    createPolygonPrimitive = (coordinates: Array<Array<any>>, option: BuildingOption) => {

        const realHeight = option.height ?? 10;

        // 将GeoJSON坐标转换为Cesium Cartesian3数组
        const positions = this.convertCoordinatesToCartesian3(coordinates[0]);

        // 处理孔洞（如果有）
        const holes = coordinates.slice(1).map(hole =>
            this.convertCoordinatesToCartesian3(hole)
        );

        // 创建墙体几何实例
        const outLineInstance = new Cesium.GeometryInstance({
            // id: "WallGeometry",
            geometry: new Cesium.WallGeometry({
                positions: positions,
                maximumHeights: new Array(positions.length).fill(
                    Number((option.elevation ?? 0) + realHeight)
                ),
                minimumHeights: new Array(positions.length).fill(option.elevation ?? 0),
            }),
        })

        const insideInstance: Cesium.GeometryInstance[] = holes.map((hole) => {
            return new Cesium.GeometryInstance({
                // id: "WallGeometry",
                geometry: new Cesium.WallGeometry({
                    positions: hole,
                    maximumHeights: new Array(hole.length).fill(
                        Number((option.elevation ?? 0) + realHeight)
                    ),
                    minimumHeights: new Array(hole.length).fill(option.elevation ?? 0),
                }),
            })

        });

        // 根据几何实例创建图元
        const polygonGeometryh: any = new Cesium.Primitive({
            geometryInstances: [...insideInstance, outLineInstance], //可以是实例数组
            appearance: new Cesium.MaterialAppearance({
                material: Cesium.Material.fromType("Color", {
                    color: option.color ?? Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                }),
            }),
            releaseGeometryInstances: false,
        })

        polygonGeometryh.options = option

        if (option.shawdow) {
            polygonGeometryh.shadows = option.shawdow;
        }

        const polygonHierarchy = new Cesium.PolygonHierarchy(positions, holes.map(hole => new Cesium.PolygonHierarchy(hole)))
        let polygonGeometryLine = new Cesium.PolygonGeometry({
            polygonHierarchy: polygonHierarchy,
            height: realHeight + (option.elevation ?? 0),
            extrudedHeight: realHeight + (option.elevation ?? 0) + 0.1,
        })
        // var pCenter = Cesium.BoundingSphere.fromPoints(
        //     polygonHierarchy.positions
        // ).center

        let polygonTopGeometryh: any = new Cesium.Primitive({
            geometryInstances: new Cesium.GeometryInstance({
                geometry: polygonGeometryLine,
            }),
            releaseGeometryInstances: false,
            appearance: new Cesium.MaterialAppearance({
                material: new Cesium.Material({
                    fabric: {
                        type: "Color",
                        uniforms: {
                            color: option.color ?? Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                        },
                    },
                }),
            }),
        })

        polygonTopGeometryh.options = option

        if (option.shawdow) {
            polygonTopGeometryh.shadows = option.shawdow;
        }

        if (option.facadeTex) {
            polygonGeometryh.appearance.material = new Cesium.Material({
                fabric: {
                    type: "DiffuseMap",
                    uniforms: {
                        image: option.facadeTex,
                        channel: "a",
                        repeat: new Cesium.Cartesian2(option.facadeURepeat ?? 1, option.floor ?? 1),
                    },
                },
            }) // 可设置为白色
        }

        if (option.rooftopTex) {
            polygonTopGeometryh.appearance.material = new Cesium.Material({
                fabric: {
                    type: "DiffuseMap",
                    uniforms: {
                        // color: Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                        image: option.rooftopTex,
                        channel: "a",
                        repeat: new Cesium.Cartesian2(option.rooftopURepeat ?? 1, option.rooftopVRepeat ?? 1),
                    },
                },
            }) // 可设置为白色
        }

        const pCollection: ExPrimitiveCollection = new Cesium.PrimitiveCollection()
        pCollection.add(polygonTopGeometryh)
        pCollection.add(polygonGeometryh)
        pCollection.type = PrimitiveCollectionType.Group
        pCollection.center = this.calcCenter(positions)
        pCollection.options = option

        return pCollection; 

    }

    calcCenter(positions: Array<any>) {
        let center = Cesium.BoundingSphere.fromPoints(positions).center
        return center
    }

    /**
     * 创建MultiPolygon Primitive
     * @param {Array} coordinates - 坐标数组
     * @param {Object} option - 属性数据
     * @returns {Cesium.PrimitiveCollection}
     */
    createMultiPolygonPrimitive = (coordinates: Array<Array<Array<any>>>, option: BuildingOption) => {
        const primitiveCollection: ExPrimitiveCollection = new Cesium.PrimitiveCollection();
        const centers: Cesium.Cartesian3[] = []
        coordinates.forEach((polygonCoords, index) => {
            option.id = `${option.id || 'multipolygon'}-${index}`
            const polygonPrimitive = this.createPolygonPrimitive(
                polygonCoords,
                option
            );

            if (polygonPrimitive) {
                primitiveCollection.add(polygonPrimitive);
                centers.push(polygonPrimitive.center ?? Cesium.Cartesian3.ZERO)
            }
        });
        primitiveCollection.type = PrimitiveCollectionType.MultiGroup
        primitiveCollection.center = this.calcCenter(centers)
        primitiveCollection.options = option
        return primitiveCollection;
    }

    /**
     * 将GeoJSON坐标转换为Cesium Cartesian3数组
     * @param {Array} coords - GeoJSON坐标数组
     * @returns {Array<Cesium.Cartesian3>}
     */
    convertCoordinatesToCartesian3 = (coords: Array<any>): Array<Cesium.Cartesian3> => {
        return coords.map(coord =>
            Cesium.Cartesian3.fromDegrees(coord[0], coord[1], coord[2] || 0)
        );
    }

    /**
     * 生成唯一ID
     * @returns {string}
     */
    generateId = () => {
        return `primitive-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
}


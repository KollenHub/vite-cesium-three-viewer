import shp from 'shpjs';
import * as Cesium from 'cesium';


export enum PrimitiveCollectionType {
    Collection,
    Group,
    MultiGroup,
}

//判断是否是一个体块的
export interface ExPrimitiveCollection extends Cesium.PrimitiveCollection {
    id?: string;
    type?: PrimitiveCollectionType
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
    static loadSHPToGeoJSON = async (shpFile: string, options = {}) => {
        try {
            console.log('开始加载SHP文件...');

            // 使用shpjs库解析SHP文件
            const geoJson = await shp(shpFile);
            console.log('SHP文件解析成功:', geoJson);

            return geoJson;
        } catch (error) {
            console.error('SHP文件加载失败:', error);
            throw error;
        }
    }


    /**
 * 根据GeoJSON几何类型创建对应的Primitive
 * @param {Object} geometry - GeoJSON几何对象
 * @param {Object} properties - 属性数据
 * @returns {Cesium.PrimitiveCollection} -如果是Polygon对象就是一个PrimitiveCollection,如果是MultiPolygon对象就是一个PrimitiveCollection（里面存的是PrimitiveCollection）
 */
    createPrimitiveFromGeoJSON = (geometry: any, properties = {}): ExPrimitiveCollection | null => {
        const { type, coordinates } = geometry;

        switch (type) {
            case 'Polygon':
                return this.createPolygonPrimitive(coordinates, properties);
            case 'MultiPolygon':
                return this.createMultiPolygonPrimitive(coordinates, properties);
                return null;
            default:
                console.warn('未知的几何类型:', type);
                return null;
        }
    }

    /**
     * 创建Polygon Primitive
     * @param {Array} coordinates - 坐标数组
     * @param {Object} properties - 属性数据
     * @returns {Cesium.Primitive}
     */
    createPolygonPrimitive = (coordinates: Array<Array<any>>, properties: any) => {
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
                    Number(properties.jzgd)
                ),
                minimumHeights: new Array(positions.length).fill(0),
            }),
        })

        const insideInstance: Cesium.GeometryInstance[] = holes.map((hole) => {
            return new Cesium.GeometryInstance({
                // id: "WallGeometry",
                geometry: new Cesium.WallGeometry({
                    positions: hole,
                    maximumHeights: new Array(hole.length).fill(
                        Number(properties.jzgd)
                    ),
                    minimumHeights: new Array(hole.length).fill(0),
                }),
            })

        });

        // 根据几何实例创建图元
        const polygonGeometryh = new Cesium.Primitive({
            geometryInstances: [...insideInstance, outLineInstance], //可以是实例数组
            appearance: new Cesium.MaterialAppearance({
                material: Cesium.Material.fromType("Color", {
                    color: Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                }),
            }),
            releaseGeometryInstances: false,
        })

        const polygonHierarchy = new Cesium.PolygonHierarchy(positions, holes.map(hole => new Cesium.PolygonHierarchy(hole)))
        let polygonGeometryLine = new Cesium.PolygonGeometry({
            polygonHierarchy: polygonHierarchy,
            height: Number(properties.jzgd),
            extrudedHeight: Number(properties.jzgd) + 0.1,
        })
        // var pCenter = Cesium.BoundingSphere.fromPoints(
        //     polygonHierarchy.positions
        // ).center

        let polygonTopGeometryh = new Cesium.Primitive({
            geometryInstances: new Cesium.GeometryInstance({
                geometry: polygonGeometryLine,
            }),
            releaseGeometryInstances: false,
            appearance: new Cesium.MaterialAppearance({
                material: new Cesium.Material({
                    fabric: {
                        type: "Color",
                        uniforms: {
                            color: Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                        },
                    },
                }),
            }),
        })

        if (properties.imgWallUrl) {
            polygonGeometryh.appearance.material = new Cesium.Material({
                fabric: {
                    type: "DiffuseMap",
                    uniforms: {
                        // color: Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                        image: properties.imgWallUrl,
                        channel: "a",
                        repeat: new Cesium.Cartesian2(properties.uRepeat, properties.jzcs),
                    },
                },
            }) // 可设置为白色
        }

        if (properties.imgHousetopUrl) {
            polygonTopGeometryh.appearance.material = new Cesium.Material({
                fabric: {
                    type: "DiffuseMap",
                    uniforms: {
                        // color: Cesium.Color.fromCssColorString("#27BEDF").withAlpha(1),
                        image: properties.imgHousetopUrl,
                        channel: "a",
                        repeat: new Cesium.Cartesian2(properties.uRepeat, properties.jzcs),
                    },
                },
            }) // 可设置为白色
        }

        const pCollection: ExPrimitiveCollection = new Cesium.PrimitiveCollection()
        pCollection.add(polygonTopGeometryh)
        pCollection.add(polygonGeometryh)
        pCollection.type = PrimitiveCollectionType.Group
        return pCollection;

    }

    /**
     * 创建MultiPolygon Primitive
     * @param {Array} coordinates - 坐标数组
     * @param {Object} properties - 属性数据
     * @returns {Cesium.PrimitiveCollection}
     */
    createMultiPolygonPrimitive = (coordinates: Array<Array<Array<any>>>, properties: any) => {
        const primitiveCollection:ExPrimitiveCollection = new Cesium.PrimitiveCollection();

        coordinates.forEach((polygonCoords, index) => {
            const polygonPrimitive = this.createPolygonPrimitive(
                polygonCoords,
                { ...properties, id: `${properties.id || 'multipolygon'}-${index}` }
            );

            if (polygonPrimitive) {
                primitiveCollection.add(polygonPrimitive);
            }
        });
        primitiveCollection.type=PrimitiveCollectionType.MultiGroup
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
        return `shape-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

























}


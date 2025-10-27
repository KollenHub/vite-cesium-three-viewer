import * as Cesium from "cesium";
import * as THREE from "three";
import { PrimitiveCollectionType, type ExPrimitiveCollection } from "./ShpDrawUtils";

const LoadTextureAsync = (url: string): Promise<THREE.Texture> => {
    return new Promise<THREE.Texture>((resolve, reject) => {
        const loader = new THREE.TextureLoader();

        loader.load(
            url,
            (texture) => {
                resolve(texture);
            },
            undefined, // onProgress is not typically used
            (event) => {
                // 创建一个包含有用信息的新Error对象
                // 注意：event对象可能没有message，所以我们主要用我们自己的消息
                const errorMessage = `Failed to load texture from URL: ${url}. `;
                console.error(errorMessage, 'Full error event:', event);

                // 创建一个新的错误对象，包含URL信息
                const customError = new Error(errorMessage);
                // 可选：将原始事件附加到自定义错误上
                (customError as any).originalEvent = event;

                reject(customError);
            }
        );
    });
};



const MeshConvert = async (origin: Cesium.Cartesian3, primitives: ExPrimitiveCollection | Cesium.Primitive) => {
    //有三种情况，一种就是单个的Primitive，一种就是PrimitiveCollection,一种是嵌套的PrimitiveCollection
    //分别对应，单独的面或者体，一个构件(Polygon,顶部和墙体材质不同)，多个构件（MultiPolygon,包含多个构件）

    const threeObjects = new Array<THREE.Mesh | THREE.Group>();

    if (primitives instanceof Cesium.Primitive) {

        const cesiumMaterial = primitives.appearance.material;
        if (!primitives.geometryInstances) return threeObjects;
        const geomInsts = primitives.geometryInstances instanceof Array ? [...primitives.geometryInstances] : [primitives.geometryInstances]

        for (let geomInst of geomInsts) {
            let geom: Cesium.Geometry | undefined;
            if (geomInst.geometry instanceof Cesium.WallGeometry) {
                geom = Cesium.WallGeometry.createGeometry(geomInst.geometry)
            }
            else if (geomInst.geometry instanceof Cesium.PolygonGeometry) {
                geom = Cesium.PolygonGeometry.createGeometry(geomInst.geometry)
            }
            if (geom) {

                const threeGeom = GeomConvert(origin!, geom);
                const pp = MaterialConvert(cesiumMaterial);
                pp.catch(ex => {
                    console.log(ex)
                })
                const threeMaterial = await pp;
                const mesh = new THREE.Mesh(threeGeom, threeMaterial);
                threeObjects.push(mesh);
            }
        }

    }
    //集合方式
    else if (primitives instanceof Cesium.PrimitiveCollection) {
        if (primitives.type == PrimitiveCollectionType.Collection) {
            for (let i = 0; i < primitives.length; i++) {
                let child = primitives.get(i)
                if (child instanceof Cesium.Primitive) {
                    const objs = await MeshConvert(origin, child)
                    threeObjects.push(...objs);
                } else if (child instanceof Cesium.PrimitiveCollection) {
                    let exChild: ExPrimitiveCollection = child
                    const objs = await MeshConvert(origin, exChild)
                    threeObjects.push(...objs)
                }
            }
        }
        else if (primitives.type == PrimitiveCollectionType.Group || primitives.type == PrimitiveCollectionType.MultiGroup) {
            let group = new THREE.Group();
            for (let i = 0; i < primitives.length; i++) {
                const objs = await MeshConvert(origin, primitives.get(i))
                group.add(...objs)
            }
            threeObjects.push(group)
        }
        // else if (primitives.type == PrimitiveCollectionType.MultiGroup) {
        //    let group=new THREE.Group();
        //    for (let i = 0; i < primitives.length; i++) { 
        //        const objs= await MeshConvert(origin, primitives.get(i))
        //        group.add(...objs)
        //    }
        // }
    }
    return threeObjects;
}


const GeomConvert = (origin: Cesium.Cartesian3, geometry: Cesium.Geometry): THREE.BufferGeometry => {

    const matrix: Cesium.Matrix4 = Cesium.Transforms.eastNorthUpToFixedFrame(origin, Cesium.Ellipsoid.WGS84);

    Cesium.Matrix4.inverseTransformation(matrix, matrix);


    const threeGeom = new THREE.BufferGeometry();
    const vertices: Float32Array = new Float32Array(geometry.attributes.position!.values.length);

    if (geometry.attributes.position) {
        for (let i = 0; i < geometry.attributes.position!.values.length; i += 3) {

            const result = Cesium.Matrix4.multiplyByPoint(matrix, new Cesium.Cartesian3(geometry.attributes.position!.values[i], geometry.attributes.position!.values[i + 1], geometry.attributes.position!.values[i + 2]), new Cesium.Cartesian3())
            //本来在Ceisum是Z轴朝上的，转换到Three要Y轴朝上，不然会颠倒
            vertices[i] = result.x;
            vertices[i + 1] = result.z;
            vertices[i + 2] = - result.y;
        }
        threeGeom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    }

    if (geometry.attributes.normal) {
        const normals: Float32Array = new Float32Array(geometry.attributes.normal!.values.length);
        for (let i = 0; i < geometry.attributes.normal!.values.length; i += 3) {
            const result = Cesium.Matrix4.multiplyByVector(matrix, new Cesium.Cartesian4(geometry.attributes.normal!.values[i], geometry.attributes.normal!.values[i + 1], geometry.attributes.normal!.values[i + 2], 0), new Cesium.Cartesian4());
            normals[i] = result.x;
            normals[i + 1] = result.y;
            normals[i + 2] = result.z;
        }
        threeGeom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    }

    if (geometry.attributes.st) {
        const uvs: Float32Array = new Float32Array(geometry.attributes.st?.values)
        for (let i = 0; i < uvs.length; i += 2) {
            uvs[i] = uvs[i];
            uvs[i + 1] = 1 - uvs[i + 1];
        }
        threeGeom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    }

    if (geometry.indices) {
        const indices: Uint32Array = new Uint32Array(geometry.indices!);
        threeGeom.setIndex(new THREE.BufferAttribute(indices, 1))
    }
    return threeGeom;
};


const MaterialConvert = async (material: Cesium.Material): Promise<THREE.Material> => {

    return new Promise<THREE.Material>((resolve, reject) => {
        const threeMaterial = new THREE.MeshBasicMaterial();
        threeMaterial.side = THREE.DoubleSide;
        if (material.type === 'DiffuseMap') {
            const { x, y } = material.uniforms.repeat;
            const url: string = material.uniforms.image;
            LoadTextureAsync(url).then(texture => {
                // console.log(texture)
                texture.wrapS = THREE.RepeatWrapping; // 水平方向重复
                texture.wrapT = THREE.RepeatWrapping; // 垂直方向重复
                texture.repeat.set(x, y); // 设置水平重复4次，垂直重复2次
                threeMaterial.map = texture;
                resolve(threeMaterial)
            }).catch(error => {
                console.log(error.message);
                reject(error);
            });

        } else if (material.type === "Color") {
            const color = material.uniforms.color;
            threeMaterial.color = new THREE.Color(color.red, color.green, color.blue);
            resolve(threeMaterial)
        }
    })

}

export { LoadTextureAsync, MeshConvert, GeomConvert, MaterialConvert } 
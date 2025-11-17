<template>
  <div class="CesiumVierwer">
    <div id="cesiumContainer">
    </div>
    <div class="ToolPanel">
      <div class="tool-item">
        <div class="tool-item-label">路径：</div>
        <el-input v-model="LastUrl" placeholder="输入要加载的模型路径" />
        <el-button type="primary" size="default" @click="invokeAddTileset" :enabled="!isLoading">加载</el-button>
      </div>
      <div class="tool-item">
        <div class="tool-item-label">路径：</div>
        <el-select v-model="locationItemPath" placeholder="Select">
          <el-option v-for="item in CacheUrlOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-button type="primary" size="default" @click="invokeFocusTilesety">定位</el-button>
      </div>
      <div class="tool-item">
        <div class="tool-item-label">路径：</div>
        <el-select v-model="removeItemPath" placeholder="Select">
          <el-option v-for="item in CacheUrlOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-button type="primary" size="default" @click="invokeRemoveTileset">移除</el-button>
      </div>
      <div class="tool-item">
        <el-button type="primary" size="default" @click="invokeClearCache">清除缓存</el-button>
        <el-button type="primary" size="default" @click="invokeAcitvePickBox">框选区域</el-button>
        <el-button type="primary" size="default" @click="invokeDeAcitvePickBox">停止框选</el-button>
        <!-- <el-checkbox v-model="isShowBox" @change="onIsShowBoxChanged" label="显示包围盒" border></el-checkbox> -->
        <el-checkbox-button v-model="IsShowBox" @change="onIsShowBoxChanged">显示包围盒</el-checkbox-button>
      </div>
      <div class="tool-item">
        <el-button type="primary" size="default" @click="invokeTest">测试</el-button>
        <el-button type="primary" size="default" @click="invokeConvertThree">Three加载gltf</el-button>
        <el-button type="primary" size="default" @click="invokeAddPrimitive">测试数据</el-button>
        <el-button type="primary" size="default" @click="invokeLoadShp">加载shp</el-button>
      </div>
      <div class="tool-item">
        <el-button type="primary" size="default" @click="invokeSavePrimitive(true)">保存Primitive为OBJ</el-button>
        <el-button type="primary" size="default" @click="invokeSavePrimitive(false)">保存Primitive为GLTF</el-button>
        <el-button type="primary" size="default"
          @click="invokeSavePrimitiveWithMaterial()">Primitive材质导为GLTF</el-button>
      </div>
      <div class="tool-item">
        <el-button type="primary" size="default" @click="invokeLoadTexture">加载纹理</el-button>
        <el-button type="primary" size="default" @click="invokeCreateFromJson">测试Json数据</el-button>
        <el-button type="primary" size="default" @click="TestCreate">测试数据</el-button>
        <el-button type="primary" size="default" @click="TestCreateGaoSu">测试高速数据</el-button>
      </div>
      <div class="tool-item">
        <el-button type="primary" size="default" @click="invokeCreateFromCurJson">测试定位数据</el-button>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import * as Cesium from 'cesium';
import CesiumNavigation from "cesium-navigation-es6";
import { ref } from 'vue';
import cacheStore from "../store/cacheStore";
import { storeToRefs } from "pinia";
import { PickRegion } from "../utils/PickRegion";
import * as turf from '@turf/turf';
import { getTilesetProjectionPolygon, Cartesian3ToTurfPolygon, CartographicToTurfPolygon } from "../utils/TurfUtils";
import { getAll3DTilesets } from "../utils/TileUtils";
import ThreeToCesium from "three-to-cesium";
import * as THREE from "three";
import { GLTFExporter, GLTFLoader, OBJExporter, type GLTF } from "three/examples/jsm/Addons.js";
import shp from "shpjs";
import { PrimitiveCollectionType, ShpDrawUtils, type BuildingOption, type ExPrimitiveCollection } from "../utils/ShpDrawUtils";
import { PrimitiveCollectionPicker, SelectOptions } from "../utils/PrimitiveCollectionPicker";
import * as threeConverter from "../utils/Cesium2Three"
import { testGeojson } from "../Test"
let viewer: Cesium.Viewer | null = null;
let pickRegion: PickRegion | null = null;
let sceneIntegrator: any | null = null;
let existPrimitives: ExPrimitiveCollection = new Cesium.PrimitiveCollection;
let primitivePicker: PrimitiveCollectionPicker | null = null;
let shpDrawer = new ShpDrawUtils()

const isLoading = ref(false)

const store = cacheStore();

const { CacheUrlOptions, LastUrl, IsShowBox } = storeToRefs(store);

const removeItemPath = ref('')

const locationItemPath = ref('')

const tilesetMap = new Map<string, Cesium.Cesium3DTileset>();

let handler: Cesium.ScreenSpaceEventHandler | null = null;

onMounted(() => {
  initCesium();
  pickRegion = new PickRegion(viewer, onFinishPickRectangle);
  handler = new Cesium.ScreenSpaceEventHandler(viewer?.scene.canvas);

  for (const option of CacheUrlOptions.value) {
    addTileset(option.value, true);
  }
  existPrimitives.type = PrimitiveCollectionType.Collection
  viewer?.scene.primitives.add(existPrimitives);
  primitivePicker = new PrimitiveCollectionPicker(existPrimitives)
  openSelectEntity();



})


const openSelectEntity = () => {
  primitivePicker?.setSelectOptions(SelectOptions.Replace)
  handler?.setInputAction((e: any) => {
    const pickedObject = viewer?.scene.pick(e.position)
    if (pickedObject?.primitive?.options?.id) {
      console.log("pickedObject.options.id", pickedObject?.primitive?.options?.id);
      primitivePicker?.select(pickedObject.primitive.options.id)
      // entity.polygon.material = Cesium.Color.fromCssColorString("#27BEDF").withAlpha(0.5)
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}


onBeforeUnmount(() => {
  if (pickRegion) {
    pickRegion.dispose();
  }
  if (handler) {
    handler.destroy();
  }
  if (viewer && !viewer.isDestroyed()) {
    viewer.destroy();
  }
  handler?.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK)
})


const invokeLoadTexture = () => {

}


const invokeCreateFromCurJson = async () => {
  fetch('/landAnalyze.json').then(res => {
    return res.json();
  }).then(data => {

    console.log(data)

    let caseItem = data
    // 清空现有图元
    existPrimitives.removeAll();

    const centers: Array<Cesium.Cartesian3> = [];
    const features = caseItem.features;

    for (const feature of features) {

      const buildingOpt: BuildingOption = {
        id: shpDrawer.generateId(),
        height: feature.properties.height | 10,
        elevation: 0,
        color: Cesium.Color.fromCssColorString('#FFFFFF'),
        shawdow: Cesium.ShadowMode.ENABLED
      };

      // console.log(buildingOpt)

      const result = shpDrawer.createPrimitiveFromGeoJSON(
        feature.geometry,
        buildingOpt
      );

      if (result) {
        existPrimitives.add(result);
        if (result.center)
          centers.push(result.center);
      }
    }

    if (centers.length > 0) {
      const prj_Origin = Cesium.BoundingSphere.fromPoints(centers).center;
      flyToPoint(prj_Origin);
    }



  }).catch(err => {
    console.log(err)
  })

}


const flyToPoint = (point: Cesium.Cartesian3) => {
  // 计算本地 ENU 变换矩阵
  const localTransform = Cesium.Transforms.eastNorthUpToFixedFrame(point);

  //回退数据
  //半径
  const radius = 500;
  //回退倍数
  const scale = 1.5;


  //计算新的位置
  const newCartesian = Cesium.Matrix4.multiplyByPoint(localTransform, new Cesium.Cartesian3(0, -radius * scale, radius * scale), new Cesium.Cartesian3());

  const totalCenterCartographic = Cesium.Cartographic.fromCartesian(newCartesian)
  totalCenterCartographic.height = 500


  viewer?.scene.camera.flyTo({
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-30),
      roll: 0
    },
    destination: Cesium.Cartesian3.fromRadians(
      totalCenterCartographic.longitude,
      totalCenterCartographic.latitude,
      totalCenterCartographic.height
    )
  });
};


let entity: Cesium.Entity | undefined = undefined;

const invokeConvertThree = () => {

  // let position = Cesium.Cartesian3.fromDegrees(113.319147, 23.1092, 0);

  // const geometry = new THREE.BoxGeometry(100, 100, 100);
  // const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xff0000 }));
  // mesh.position.x += 100;
  // sceneIntegrator.add(mesh, position)

  // viewer?.entities.add({
  //   position: position,
  //   box: {
  //     dimensions: new Cesium.Cartesian3(100, 100, 100),
  //     fill: true,
  //     material: Cesium.Color.YELLOW
  //   }
  // });


  let loader: GLTFLoader = new GLTFLoader();

  let position = new Cesium.Cartesian3(-2323712.636993495, 5389347.052730499, 2488875.1053735116);

  loader.load('/test1.glb', (gltf: GLTF) => {
    sceneIntegrator.add(gltf.scene, position)
  })

}


const invokeLoadShp = async () => {
  // 加载远程SHP文件
  // try {
  const geojson: any = await shp('/shpfile/shpfile.zip');
  console.log(geojson);
  // 处理获取到的GeoJSON数据
  // console.log(geojson);
  CreatePrimitiveFromShp(geojson.features)
  // } catch (error) {
  //   console.error('加载SHP文件失败:', error);
  // }
}


const TestCreateGaoSu = () => {

  existPrimitives.removeAll();
  fetch(`/gaosu.json?${new Date().getTime()}`).then(res => res.json()).then(data => {
    const centers: any[] = []
    const features = data.features
    for (let i = 0; i < features.length; i++) {
      const buildingOpt: BuildingOption = {
        id: shpDrawer.generateId(),
        lineWidth: features[i].properties.width ?? 10,
        color: Cesium.Color.fromCssColorString('#ff0000')
      }

      const result = shpDrawer.createPrimitiveFromGeoJSON(features[i].geometry, buildingOpt)

      if (result) {
        centers.push(result.center)
        // viewer?.scene.primitives.add(result)
        existPrimitives.add(result)
      }
    }

    const totalCenter = Cesium.BoundingSphere.fromPoints(centers).center;

    // 计算本地 ENU 变换矩阵
    const localTransform = Cesium.Transforms.eastNorthUpToFixedFrame(totalCenter);

    //回退数据
    //半径
    const radius = 500;
    //回退倍数
    const scale = 1.5;


    //计算新的位置
    const newCartesian = Cesium.Matrix4.multiplyByPoint(localTransform, new Cesium.Cartesian3(0, -radius * scale, radius * scale), new Cesium.Cartesian3());

    const totalCenterCartographic = Cesium.Cartographic.fromCartesian(newCartesian)
    totalCenterCartographic.height = 500

    viewer?.scene.camera.flyTo({
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-30),
        roll: 0
      },
      destination: Cesium.Cartesian3.fromRadians(totalCenterCartographic.longitude, totalCenterCartographic.latitude, totalCenterCartographic.height)
    })


  })

  // #可以的

  // const polylines = viewer?.scene.primitives.add(new Cesium.PolylineCollection());
  //   const polyline = polylines.add({
  //     positions: Cesium.Cartesian3.fromDegreesArray([
  //       -110.0, 42.0, -85.0, 36.0, -100.0, 25.0, -77.0, 12.0,
  //     ]),
  //     width: 10.0,
  //   });


  // //绘制线
  // //定义几何形状
  // var polyline = new Cesium.GeometryInstance({
  //   geometry: new Cesium.PolylineGeometry({
  //     positions: Cesium.Cartesian3.fromDegreesArray([
  //       108.0, 31.0, 100.0, 36.0, 105.0, 39.0,
  //     ]),
  //     width: 10.0,
  //   }),
  // });
  // //定义外观
  // var polylineAppearance = new Cesium.PolylineMaterialAppearance({
  //   material: Cesium.Material.fromType("Color", {
  //     color: new Cesium.Color(1.0, 1.0, 0.0, 1.0),
  //   }),
  // });
  // //创建Primitive
  // var addPolylineGeometry = new Cesium.Primitive({
  //   geometryInstances: polyline,
  //   appearance: polylineAppearance,
  // });

  // viewer?.scene.primitives.add(addPolylineGeometry);


  //   viewer?.scene.camera.flyTo({
  //     orientation: {
  //       heading: Cesium.Math.toRadians(0),
  //       pitch: Cesium.Math.toRadians(-90),
  //       roll: 0
  //     },
  //     destination: Cesium.Cartesian3.fromDegrees(108.0, 31.0, 100)
  //   })


}


const TestCreate = () => {

  const features = [
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.42699783200565,
              31.204923844840334
            ],
            [
              121.42703933398202,
              31.205053980306467
            ],
            [
              121.4267350350802,
              31.20512497470058
            ],
            [
              121.42669353310383,
              31.20499483923445
            ],
            [
              121.42699783200565,
              31.204923844840334
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 0,
        "area": 450,
        "useType": "居住",
        "height": 15
      }
    },
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.42668579697856,
              31.204996087578376
            ],
            [
              121.42671899855966,
              31.20510019595128
            ],
            [
              121.42626691113112,
              31.20520567011791
            ],
            [
              121.42623370955003,
              31.205101561745003
            ],
            [
              121.42668579697856,
              31.204996087578376
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 0,
        "area": 534.84,
        "useType": "居住",
        "height": 9
      }
    },
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.4270997053951,
              31.205333719310286
            ],
            [
              121.42713166072382,
              31.20544738397693
            ],
            [
              121.4266836105261,
              31.205539533914532
            ],
            [
              121.42665165519738,
              31.205425869247886
            ],
            [
              121.4270997053951,
              31.205333719310286
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 0,
        "area": 569.79,
        "useType": "居住",
        "height": 54
      }
    },
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.42666647975672,
              31.205393975926082
            ],
            [
              121.42670580939208,
              31.205533870900414
            ],
            [
              121.42639913458386,
              31.20559694433412
            ],
            [
              121.4263598049485,
              31.205457049359783
            ],
            [
              121.42666647975672,
              31.205393975926082
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 0,
        "area": 480,
        "useType": "居住",
        "height": 66
      }
    },
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.42700250670855,
              31.205263258624967
            ],
            [
              121.42697217307133,
              31.20514185612849
            ],
            [
              121.42638145565677,
              31.205274074250173
            ],
            [
              121.42642380828255,
              31.205388133642007
            ],
            [
              121.42700250670855,
              31.205263258624967
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 0,
        "area": 750.3260507583618,
        "useType": "绿地",
        "height": 0.5
      }
    },
    {
      "geometry": {
        "coordinates": [
          [
            [
              121.42684450045348,
              31.20550644387943
            ],
            [
              121.4266836105261,
              31.205539533914532
            ],
            [
              121.42665165519738,
              31.205425869247886
            ],
            [
              121.42681254512476,
              31.205392779212783
            ],
            [
              121.42684450045348,
              31.20550644387943
            ]
          ]
        ],
        "type": "Polygon"
      },
      "type": "Feature",
      "properties": {
        "elevation": 54,
        "area": 204.60458440152055,
        "useType": "居住",
        "height": 57
      }
    }
  ]

  existPrimitives.removeAll();

  const centers: any[] = []
  for (let i = 0; i < features.length; i++) {
    const buildingOpt: BuildingOption = {
      id: shpDrawer.generateId(),
      height: features[i].properties.height,
      elevation: features[i].properties.elevation,
      color: Cesium.Color.fromCssColorString(features[i].properties.useType === '绿地' ? 'rgb(86, 187, 107)' : '#FFFFFF'),
      shawdow: Cesium.ShadowMode.ENABLED,
    }

    // if (i % 3 == 0) {
    //   buildingOpt.facadeTex = `/wall/0${i % 5 + 1}.jpg`
    //   buildingOpt.rooftopTex = `/top/0${i % 5 + 1}.png`
    //   buildingOpt.facadeURepeat = 10;
    //   buildingOpt.rooftopURepeat = 10;
    //   buildingOpt.rooftopVRepeat = 10;
    //   buildingOpt.floor = Math.ceil(features[i].properties.height / 3)
    // }

    const result = shpDrawer.createPrimitiveFromGeoJSON(features[i].geometry, buildingOpt)

    if (result) {
      existPrimitives.add(result)
      centers.push(result.center)
    }
  }

  const totalCenter = Cesium.BoundingSphere.fromPoints(centers).center;

  // 计算本地 ENU 变换矩阵
  const localTransform = Cesium.Transforms.eastNorthUpToFixedFrame(totalCenter);

  //回退数据
  //半径
  const radius = 500;
  //回退倍数
  const scale = 1.5;


  //计算新的位置
  const newCartesian = Cesium.Matrix4.multiplyByPoint(localTransform, new Cesium.Cartesian3(0, -radius * scale, radius * scale), new Cesium.Cartesian3());

  const totalCenterCartographic = Cesium.Cartographic.fromCartesian(newCartesian)
  totalCenterCartographic.height = 500

  viewer?.scene.camera.flyTo({
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-30),
      roll: 0
    },
    destination: Cesium.Cartesian3.fromRadians(totalCenterCartographic.longitude, totalCenterCartographic.latitude, totalCenterCartographic.height)
  })

  console.log(existPrimitives)

}



const CreatePrimitiveFromShp = (data: any) => {

  existPrimitives.removeAll();
  for (let i = 0; i < data.length; i++) {
    if (i % 3 == 0) {
      data[i].properties.imgWallUrl = `/wall/0${i % 5 + 1}.jpg`
      data[i].properties.imgHousetopUrl = `/top/0${i % 5 + 1}.png`
      data[i].properties.uRepeat = 10;
    }

    const result = shpDrawer.createPrimitiveFromGeoJSON(data[i].geometry, data[i].properties)

    if (result) {
      // viewer?.scene.primitives.add(result)
      existPrimitives.add(result)

    }
  }

  viewer?.scene.camera.flyTo({ destination: Cesium.Cartesian3.fromDegrees(114.226427, 22.686409, 1000) })

  console.log(data.length)

  console.log(viewer?.scene.primitives)
}


const invokeAddPrimitive = () => {
  // let position = Cesium.Cartesian3.fromDegrees(113.319147, 23.1092, 1000);

  let positions = Cesium.Cartesian3.fromDegreesArray([
    113.319147,
    23.1092,
    113.329147,
    23.1092,
    113.319147,
    23.1292,
  ]);
  existPrimitives.add(createPrimitive(positions));
}



const invokeSavePrimitiveWithMaterial = async () => {
  const threeScene = new THREE.Scene();
  const origin = Cesium.Cartesian3.fromDegrees(121.42668579697856,
    31.204996087578376, 0)

  let threeObjs = await threeConverter.MeshConvert(origin, existPrimitives)

  threeScene.add(...threeObjs)

  if (threeScene.children.length > 0)
    onExporterModel(threeScene)

}

const invokeCreateFromJson = () => {

  console.log(testGeojson)
  existPrimitives.removeAll();
  for (let i = 0; i < testGeojson.data[0].features.length; i++) {
    if (i % 3 == 0) {
      testGeojson.data[0].features[i].properties.imgWallUrl = `/wall/0${i % 5 + 1}.jpg`
      testGeojson.data[0].features[i].properties.imgHousetopUrl = `/top/0${i % 5 + 1}.png`
      testGeojson.data[0].features[i].properties.uRepeat = 10;
    }

    const result = shpDrawer.createPrimitiveFromGeoJSON(testGeojson.data[0].features[i].geometry, testGeojson.data[0].features[i].properties)

    if (result) {
      // viewer?.scene.primitives.add(result)
      existPrimitives.add(result)

    }
  }
}

// const invokeSavePrimitiveWithMaterial = async () => {
//   let origin: Cesium.Cartesian3 | undefined = undefined;
//   const threeScene = new THREE.Scene();
//   for (let i = 0; i < existPrimitives.length; i++) {
//     let cesiumPrimitve = existPrimitives.get(i);
//     const cesiumMaterial = cesiumPrimitve.appearance.material;
//     if (!cesiumPrimitve.geometryInstances) continue;
//     const geomInsts = cesiumPrimitve.geometryInstances instanceof Array ? [...cesiumPrimitve.geometryInstances] : [cesiumPrimitve.geometryInstances]

//     for (let geomInst of geomInsts) {
//       let geom: Cesium.Geometry | undefined;
//       if (geomInst.geometry instanceof Cesium.WallGeometry) {
//         geom = Cesium.WallGeometry.createGeometry(geomInst.geometry)
//       }
//       else if (geomInst.geometry instanceof Cesium.PolygonGeometry) {
//         geom = Cesium.PolygonGeometry.createGeometry(geomInst.geometry)
//       }
//       if (geom) {
//         if (!origin) {
//           origin = geom.boundingSphere?.center;
//         }
//         const threeGeom = threeConverter.GeomConvert(origin!, geom);
//         const pp = threeConverter.MaterialConvert(cesiumMaterial);
//         pp.catch(ex => {
//           console.log(ex)
//         })
//         const threeMaterial = await pp;
//         const mesh = new THREE.Mesh(threeGeom, threeMaterial);
//         threeScene.add(mesh)
//       }
//     }
//   }
//   console.log("Origin", origin)

//   onExporterModel(threeScene)

// }


const invokeSavePrimitive = (isObj: boolean) => {

  let origin: Cesium.Cartesian3 | undefined = undefined;

  let geometryes: Cesium.Geometry[] = [];

  for (let i = 0; i < existPrimitives.length; i++) {

    let cesiumPrimitve = existPrimitives.get(i);
    if (cesiumPrimitve instanceof Cesium.Primitive) {
      let geometry: Cesium.Geometry | undefined = undefined;
      if (cesiumPrimitve.geometryInstances instanceof Array) {

        const polyGeo: Cesium.PolygonGeometry = cesiumPrimitve.geometryInstances[0].geometry as unknown as Cesium.PolygonGeometry;
        geometry = Cesium.PolygonGeometry.createGeometry(polyGeo);
      }
      else if (cesiumPrimitve.geometryInstances instanceof Cesium.GeometryInstance) {

        const polyGeo: Cesium.PolygonGeometry = cesiumPrimitve.geometryInstances.geometry as unknown as Cesium.PolygonGeometry;
        geometry = Cesium.PolygonGeometry.createGeometry(polyGeo);
      }
      if (geometry) {
        if (!origin) {
          origin = geometry.boundingSphere?.center;
        }
        geometryes.push(geometry);
      }
    }
  }

  //转换成gltf数据
  const scene = new THREE.Scene();
  for (let i = 0; i < geometryes.length; i++) {
    const material = new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide });
    const threeGeom = threeConverter.GeomConvert(origin!, geometryes[i]);
    const mesh = new THREE.Mesh(threeGeom, material);
    scene.add(mesh);
  }
  if (isObj) {
    OnExportObjModel(scene);
  } else {
    onExporterModel(scene);
  }
  console.log("Origin", origin)

}

const OnExportObjModel = (scene: THREE.Scene) => {

  const exporter = new OBJExporter();
  const objData = exporter.parse(scene);
  saveString(objData, `${new Date().toLocaleString()}.obj`);
}


const onExporterModel = (scene: THREE.Scene) => {
  const exporter = new GLTFExporter();
  const options = {
    trs: true,      // 是否保留位置、旋转、缩放信息
    binary: true,
    embedImages: true,//是否嵌入贴图
    onlyVisible: true, //是否只导出可见物体
    forcePowerOfTwoTextures: true,
    includeCustomMaterials: true, //指定是否包含自定义材质
    includeCustomAttributes: true, //   指定是否包含自定义属性
    includeCustomTextures: true, // 指定是否包含自定义纹理
    includeCustomSamplers: true, // 指定是否包含自定义采样器
    includeCustomImages: true, //   指定是否包含自定义图像
    includeCustomTechniques: true, //   指定是否包含自定义技术
    includeCustomMaterialsCommon: true, //指定是否包含自定义 MaterialsCommon

    includeCustomMeshes: true,//指定是否包含自定义网格
    includeCustomSkins: true, //指定是否包含自定义皮肤
    includeCustomNodes: true, // 指定是否包含自定义节点
    includeCustomGeometries: true, //指定是否包含自定义几何体
    includeCustomPrograms: true, // 指定是否包含自定义程序
    includeCustomShaders: true, //指定是否包含自定义着色器
    includeCustomExtensions: true, //指定是否包含自定义扩展。如果设置为true，则会包含在导出中定义的自定义GLTF扩展
  }
  exporter.parse(scene, function (result) {
    console.log(result)
    if (result instanceof ArrayBuffer) {
      // 将结果保存为GLB二进制文件
      saveArrayBuffer(result, `${new Date().toLocaleString()}.glb`);
    } else {
      // 将结果保存为GLTF JSON文件
      saveString(JSON.stringify(result), `${new Date().toLocaleString()}.gltf`);
    }

  }, (err: any) => {
    console.error(err);
  }, options);
}

const saveArrayBuffer = (buffer: ArrayBuffer, filename: string) => {
  // 将二进制数据保存为文件
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const saveString = (text: string, filename: string) => {
  // 将字符串数据保存为文件
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const createPrimitive = (positions: Cesium.Cartesian3[]): Cesium.Primitive => {

  const greenPolygonInstance = new Cesium.GeometryInstance({
    geometry: Cesium.PolygonGeometry.fromPositions({
      positions: positions,
      extrudedHeight: 50.0,
      vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
    }),
    attributes: {
      color: Cesium.ColorGeometryInstanceAttribute.fromColor(
        Cesium.Color.GREEN
      ),
    },
  });


  const primitive = viewer?.scene.primitives.add(
    new Cesium.Primitive({
      geometryInstances: [
        greenPolygonInstance,
      ],
      appearance: new Cesium.PerInstanceColorAppearance({
        closed: true,
        translucent: false,
      }),
      //必须要设置不释放数据
      releaseGeometryInstances: false
    })
  );

  let location = positions[0].clone();

  let graphic = Cesium.Cartographic.fromCartesian(location);
  graphic.height = 10000;


  viewer?.camera.flyTo({
    destination: Cesium.Cartesian3.fromRadians(graphic.longitude, graphic.latitude, graphic.height),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-90),
      roll: 0
    }
  });


  return primitive;

}

const invokeTest = () => {
  let activeShapePoints: Cesium.Cartesian3[] = [];
  handler = new Cesium.ScreenSpaceEventHandler(viewer?.scene.canvas);
  handler.setInputAction(function (click: any) {
    if (entity) {
      viewer?.entities.remove(entity);
      entity = undefined;
    }
    const position = viewer?.scene.pickPosition(click.position);
    if (!position) return;

    activeShapePoints.push(position);
    if (activeShapePoints.length === 4) {
      entity = viewer?.entities.add({
        polygon: {
          hierarchy: activeShapePoints,
          material: Cesium.Color.YELLOW.withAlpha(0.5)
        }
      });
      activeShapePoints = [];
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
}

/**
 * 检测两个多边形之间的空间关系
 * @param {Array} poly1 多边形1 [[lng,lat],...]
 * @param {Array} poly2 多边形2 [[lng,lat],...]
 * @returns {Object} {
 *   relation: 'contains'|'within'|'intersects'|'disjoint',
 *   intersectionArea: Number // 相交面积(可选)
 * }
 */
const analyzePolygonRelation = (pickRegionCoordinates: Cesium.Cartesian3[]) => {

  //将最后一个点置为起点，这里最后一个本来是选择时的临时点
  pickRegionCoordinates[pickRegionCoordinates.length - 1] = pickRegionCoordinates[0];

  const turfRegion = Cartesian3ToTurfPolygon(pickRegionCoordinates);

  const tilesetsArray = getAll3DTilesets(viewer!);

  const matchTilesets: Cesium.Cesium3DTileset[] = [];


  for (let i = 0; i < tilesetsArray.length; i++) {

    const cartographicPoints = getTilesetProjectionPolygon(tilesetsArray[i]);

    const tilesetRegion = CartographicToTurfPolygon(cartographicPoints);

    // 1. 检查包含关系
    if (turf.booleanContains(turfRegion, tilesetRegion)) {
      // console.log('all-contains：', (tilesetsArray[i] as any)._url)
      // return { relation: 'all-contains' };
      matchTilesets.push(tilesetsArray[i]);
      continue;
    }
    if (turf.booleanContains(tilesetRegion, turfRegion)) {

      // console.log('within：', (tilesetsArray[i] as any)._url)
      matchTilesets.push(tilesetsArray[i]);
      continue
      // return { relation: 'within' };
    }

    // 2. 检查相交关系
    if (turf.booleanIntersects(turfRegion, tilesetRegion)) {
      // // 可选：计算相交面积
      // const intersection = turf.intersect(turfRegion, tilesetRegion);
      // const area = intersection ? turf.area(intersection) : 0;

      // return {
      //   relation: 'intersects',
      //   intersectionArea: area
      // };

      // return { relation: 'intersects' };
      matchTilesets.push(tilesetsArray[i]);
      // console.log('intersects:', (tilesetsArray[i] as any)._url)
      continue
    }
  }
  console.log((matchTilesets[0] as any)._url);

  if (matchTilesets.length > 0) {

    const matrix4: Cesium.Matrix4 = new Cesium.Matrix4();

    Cesium.Matrix4.multiply(matchTilesets[0].modelMatrix.clone(), matchTilesets[0].root.transform.clone(), matrix4);

    Cesium.Matrix4.inverse(matrix4, matrix4);


    const showPoints: any[] = [];

    pickRegionCoordinates.map((point) => {

      const result = Cesium.Matrix4.multiplyByPoint(matrix4, point, new Cesium.Cartesian3())
      showPoints.push({
        x: result.x,
        y: result.y,
      })
    });

    console.log(showPoints);
  }
}


const onFinishPickRectangle = (points: Cesium.Cartesian3[]) => {
  console.log(points);

  points.slice(points.length - 1, 1);

  const primitive = createPrimitive(points);

  // generatePrimitives.push(primitive);

  // analyzePolygonRelation(points)

  pickRegion?.DeActive();
};


const invokeAcitvePickBox = () => {
  pickRegion?.Active();
}

const invokeDeAcitvePickBox = () => {
  pickRegion?.DeActive();
}

const onIsShowBoxChanged = () => {
  for (const item of tilesetMap.values()) {
    item.debugShowBoundingVolume = IsShowBox.value;
  }
}

const invokeClearCache = () => {
  // tilesetMap.forEach((item: any) => {
  //   console.log(item);
  //   removeTileset(item.key)
  // });
  for (const [key] of tilesetMap) {
    removeTileset(key)
  }
}


const invokeAddTileset = () => {
  console.log(LastUrl.value);
  addTileset(LastUrl.value)
}

const invokeRemoveTileset = () => {
  removeTileset(removeItemPath.value)
}

const invokeFocusTilesety = () => {
  locateToUrl(locationItemPath.value)
}


const addTileset = (path: string, isCache: boolean = false) => {
  if (path === '') {
    return;
  }
  isLoading.value = true;
  removeTileset(path);
  Cesium.Cesium3DTileset.fromUrl(path).then((tileset: any) => {
    tileset.debugShowBoundingVolume = IsShowBox.value;
    // viewer.entities.add(tileset);
    viewer?.scene.primitives.add(tileset);
    console.log('addTileset', viewer?.scene.primitives);
    const urlObj = new URL(path);

    // 获取路径名并分割
    const pathParts = urlObj.pathname.split('/');
    const folderName = pathParts[2]; // "test1"
    tilesetMap.set(path, tileset);
    if (!isCache) {
      CacheUrlOptions.value.push({ label: folderName, value: path });
      locateToUrl(path)
    }
  }).catch((err: any) => {
    console.log('addTileset error', err);
  }).finally(() => {
    isLoading.value = false;
  });
}

const removeTileset = (jsonUrl: string) => {
  console.log('removeTileset', jsonUrl);
  if (tilesetMap.get(jsonUrl)) {
    //移除之前的tile
    viewer?.scene.primitives.remove(tilesetMap.get(jsonUrl));
    tilesetMap.delete(jsonUrl);
    for (let i = 0; i < CacheUrlOptions.value.length; i++) {
      if (CacheUrlOptions.value[i].value === jsonUrl) {
        CacheUrlOptions.value.splice(i, 1);
        break;
      }
    }
  }
};

const locateToUrl = (url: string) => {
  if (tilesetMap.get(url)) {
    console.log('locateToUrl', url)
    const center = tilesetMap.get(url)!.boundingSphere.center;
    const radius = tilesetMap.get(url)!.boundingSphere.radius;
    // 将中心点转换为经纬度
    const ellipsoid = Cesium.Ellipsoid.WGS84;
    const cartographic = ellipsoid.cartesianToCartographic(center);
    const latitude = Cesium.Math.toDegrees(cartographic.latitude);
    const longitude = Cesium.Math.toDegrees(cartographic.longitude);
    const height = cartographic.height;

    // 1. 球坐标转笛卡尔坐标
    let newCartesian = Cesium.Cartesian3.fromDegrees(
      longitude,
      latitude,
      height
    );

    //回退倍数
    const scale = 3;

    let locationTransform = Cesium.Transforms.eastNorthUpToFixedFrame(newCartesian);

    newCartesian = Cesium.Matrix4.multiplyByPoint(locationTransform, new Cesium.Cartesian3(0, -radius * scale, radius * scale), new Cesium.Cartesian3());

    // 可选：平滑动画飞行到目标位置
    viewer?.camera.flyTo({
      destination: newCartesian,
      orientation: {
        heading: Cesium.Math.toRadians(0.0), // 朝北（0度）
        pitch: Cesium.Math.toRadians(-45.0), // 垂直向下（-90度）
        roll: 0.0, // 没有旋转
      },
      duration: 3, // 飞行持续时间，单位：秒
    });
  }
}

const initCesium = () => {
  Cesium.Ion.defaultAccessToken =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJiMDg0ZDUwZS01NGJmLTQyZWMtODY0My02MTBkZGFhYjFjODQiLCJpZCI6MTcxMzYyLCJpYXQiOjE3NTc5MDA3MDh9.6buxTxEXRCTB9mOzKnVnnHLKsUzRH03zwBUwBlPpo1o";
  viewer = new Cesium.Viewer("cesiumContainer", {
    targetFrameRate: 60, //设置最大频率数
    maximumRenderTimeChange: Infinity, // 无操作时自动渲染帧率，设为数字会消耗性能，Infinity为无操作不渲染
    useBrowserRecommendedResolution: false, // 是否选择浏览器推荐分辨率
    terrainShadows: Cesium.ShadowMode.DISABLED, // 地质接收阴影
    sceneMode: Cesium.SceneMode.SCENE3D,
    animation: false, // 禁用动画控件
    baseLayerPicker: false, // 禁用图层选择器
    fullscreenButton: false, // 禁用全屏按钮
    geocoder: false, // 禁用地理编码器
    homeButton: false, // 禁用 Home 按钮
    infoBox: true, // 禁用信息框
    sceneModePicker: false, // 禁用场景模式选择器
    selectionIndicator: false, // 禁用选择指示器
    timeline: false, // 禁用时间轴
    navigationHelpButton: true, // 禁用导航帮助按钮
    navigationInstructionsInitiallyVisible: false, // 初始导航说明不可见
    vrButton: false, // 禁用 VR 按钮
    shadows: false, // 禁用阴影
    skyAtmosphere: false, // 禁用天空大气效果
    scene3DOnly: true,
  });

  //设置帧率
  viewer.scene.debugShowFramesPerSecond = true;
  // viewer.scene.debugShowCommands=true;
  // viewer.scene.debugShowFrustumPlanes=true;



  //设置指北针

  new CesiumNavigation(viewer, {
    // 用于在使用重置导航重置地图视图时设置默认视图控制。接受的值是Cesium.Cartographic 和Cesium.Rectangle.     
    // defaultResetView: Cesium.Cartographic.fromDegrees(110, 30, 2000000),
    // 罗盘     
    enableCompass: true,
    // 缩放控件     
    enableZoomControls: true,
    // 距离图例     
    enableDistanceLegend: true,
    // 指南针外环     
    enableCompassOuterRing: true
  });


  //添加three
  sceneIntegrator = new ThreeToCesium(viewer)

  viewer.scene.postRender.addEventListener(() => {
    sceneIntegrator.update();
  });
}


</script>
<style>
#cesiumContainer {
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 0;
}

.cesium-viewer-toolbar,
.cesium-viewer-bottom {
  display: none;
}

.ToolPanel {
  position: fixed;
  min-width: 400px;
  min-height: 200px;
  padding: 10px;
  background-color: #FFFFFF60;
  bottom: 20px;
  right: 20px;
  border-radius: 5px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tool-item {

  padding: 0 10px;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 5px;

}

.tool-item-label {
  width: 80px;
}

.el-checkbox-button {
  height: 32px;

}

.el-checkbox-button__inner {
  height: 32px;
  padding: 0px 10px !important;
  font-size: 14px !important;
  line-height: 32px !important;
}

.el-button+.el-button {
  margin-left: 0 !important;

}
</style>

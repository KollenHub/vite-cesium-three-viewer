import * as Cesium from "cesium";

/*
搭配ShpDrawUtils.ts使用
用以选中某个对象

使用示例

let existPrimitives = new Cesium.PrimitiveCollection;
let primitivePicker = new PrimitiveCollectionPicker(existPrimitives,Cesium.Color.YELLOW,SelectOptions.Replace)
viewer.scene.primitives.add(existPrimitives);

//可以通过setSelectOptions和setColor来调整是否累加选中，以及选中颜色
//可以通过clearSelection来取消选中


let handler = new Cesium.ScreenSpaceEventHandler(viewer?.scene.canvas);

 handler?.setInputAction((e: any) => {
    const pickedObject = viewer?.scene.pick(e.position)
    if (pickedObject?.primitive?.options?.id) {
      //也选中列表
      primitivePicker?.select(pickedObject.primitive.options.id)
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)


*/

export enum SelectOptions {
    Append,
    Replace,
}


export class PrimitiveCollectionPicker {
    _pickedPrimitives: Cesium.PrimitiveCollection;
    _originPrimitiveCollection: Cesium.PrimitiveCollection;
    _defaultColor: Cesium.Color;
    _selectOptions: SelectOptions;

    constructor(primitiveCollection: Cesium.PrimitiveCollection, heightlightColor?: Cesium.Color, selectOptions: SelectOptions = SelectOptions.Replace) {
        this._defaultColor = heightlightColor ?? Cesium.Color.fromCssColorString("#ff0000").withAlpha(1);
        this._originPrimitiveCollection = primitiveCollection;
        this._pickedPrimitives = new Cesium.PrimitiveCollection();
        this._selectOptions = selectOptions;
    }

    setSelectOptions(selectOptions: SelectOptions) {
        this._selectOptions = selectOptions;
    }

    setColor(color: Cesium.Color) {
        this._defaultColor = color;
    }


    select(ids: string | Array<string>) {
        const selectIds = (ids instanceof String) ? [ids] : ids;
        if (this._selectOptions == SelectOptions.Replace) {
            this.clearSelection();
        }
        for (let i = 0; i < this._originPrimitiveCollection.length; i++) {
            let primitive = this._originPrimitiveCollection.get(i);
            if (selectIds.includes(primitive.options?.id ?? 'INVALID')) {
                this.#selectRecursive(primitive)
                this._pickedPrimitives.add(primitive);
            }
        }
    }

    #selectRecursive(primitive: Cesium.PrimitiveCollection | Cesium.Primitive) {
        if (primitive instanceof Cesium.Primitive) {
            console.log("primitive: select");
            primitive.appearance.material.uniforms.color = this._defaultColor;
        } else if (primitive instanceof Cesium.PrimitiveCollection) {
            for (let i = 0; i < primitive.length; i++) {
                let child = primitive.get(i);
                this.#selectRecursive(child)
            }
        }
    }

    clearSelection() {
        for (let i = 0; i < this._pickedPrimitives.length; i++) {
            let primitive = this._pickedPrimitives.get(i);
            this.#resetColor(primitive);
        }
        this._pickedPrimitives = new Cesium.PrimitiveCollection();
    }

    #resetColor(primitive: Cesium.PrimitiveCollection | Cesium.Primitive) {
        if (primitive instanceof Cesium.Primitive) {
            console.log("primitive: reset", (primitive as any).options?.color);
            primitive.appearance.material.uniforms.color = (primitive as any).options?.color;
        } else if (primitive instanceof Cesium.PrimitiveCollection) {
            for (let i = 0; i < primitive.length; i++) {
                let child = primitive.get(i);
                this.#resetColor(child)
            }
        }
    }

}
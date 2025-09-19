import * as Cesium from 'cesium'
export class PickRectangle {

    _viewer: any
    _isActive: Boolean = false
    _handler: any
    _startPosition: any = null
    _endPosition: any = null
    _selectionEntity: any = null


      OnPickRectangleFinish?: (west: any, south: any, east: any, north: any) => void; 


    constructor(viewer: any, callback?: (west: any, south: any, east: any, north: any) => void){
        this._viewer = viewer
        this._handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
        this.init();
        this.OnPickRectangleFinish = callback
    }


    Active() {
        this._isActive = true
        this._startPosition = null;
        this._endPosition = null;
        if (this._selectionEntity) {
            this._viewer.entities.remove(this._selectionEntity)
        }
    }

    DeActive() {
        this._isActive = false
        this._startPosition = null;
        this._endPosition = null;
        if (this._selectionEntity) {
            this._viewer.entities.remove(this._selectionEntity)
            this._selectionEntity = null
        }
    }



    dispose() {
        if (this._handler) {
            this._handler.destroy()
        }
    }

    init() {
        //鼠标点击
        this._handler.setInputAction((click: any) => {
            if (!this._isActive) return;
            if(this._startPosition) return;
            console.log('click', click)
            const position = this._viewer.scene.pickPosition(click.position)
            if (!Cesium.defined(position)) return
            this._startPosition = position
            this._endPosition = position

            if (!this._selectionEntity) {
                this._selectionEntity = this._viewer.entities.add({
                    rectangle: {
                        coordinates: new Cesium.CallbackProperty(() => {
                            if (!this._startPosition || !this._endPosition) return undefined
                            return Cesium.Rectangle.fromCartesianArray([this._startPosition, this._endPosition])
                        }, false),
                        material: Cesium.Color.YELLOW.withAlpha(0.4),
                        outline: true,
                        outlineColor: Cesium.Color.RED
                    }
                })
            }
        }, Cesium.ScreenSpaceEventType.LEFT_DOWN)

        // 鼠标移动
        this._handler.setInputAction((movement: any) => {
            if (!this._isActive) return
            if (!this._startPosition) return
            const newPosition = this._viewer.scene.pickPosition(movement.endPosition)
            if (!Cesium.defined(newPosition)) return
            this._endPosition = newPosition

        }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

        // 鼠标释放
        this._handler.setInputAction(() => {
            if (!this._isActive) return
            console.log("release")
            if (this._startPosition && this._endPosition) {
                const rect = Cesium.Rectangle.fromCartesianArray([this._startPosition, this._endPosition])
                const west = Cesium.Math.toDegrees(rect.west)
                const south = Cesium.Math.toDegrees(rect.south)
                const east = Cesium.Math.toDegrees(rect.east)
                const north = Cesium.Math.toDegrees(rect.north)
                // console.log('框选区域:', { west, south, east, north })
                if (this.OnPickRectangleFinish) {
                    this.OnPickRectangleFinish(west, south, east, north);
                }
            }

            this._startPosition = null
            this._endPosition = null
        }, Cesium.ScreenSpaceEventType.RIGHT_UP)
    }
}
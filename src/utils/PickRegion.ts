import * as Cesium from 'cesium'
export class PickRegion {

    _viewer: any
    _isActive: Boolean = false
    _handler: any
    _pickPoints: Cesium.Cartesian3[] = []
    _pickAreaRegion: any = null


    OnPickRectangleFinish?: (points:Cesium.Cartesian3[]) => void;


    constructor(viewer: any, callback?: (points:Cesium.Cartesian3[]) => void) {
        this._viewer = viewer
        this._handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
        this.init();
        this.OnPickRectangleFinish = callback
    }


    Active() {
        this._isActive = true
        if (this._pickAreaRegion) {
            this._viewer.entities.remove(this._pickAreaRegion)
        }
    }

    DeActive() {
        this._isActive = false
        if (this._pickAreaRegion) {
            this._viewer.entities.remove(this._pickAreaRegion)
            this._pickAreaRegion = null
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
            console.log('current points num:', this._pickPoints.length)
            const pickPos = this._viewer.scene.pickPosition(click.position)
            if (this._pickPoints.length < 1) {

                this._pickPoints.push(pickPos)
            } else if (this._pickPoints.length == 1) {
                //第三个点
                this._pickPoints.push(pickPos)
                //加入最后一个点
                this._pickPoints.push(pickPos)
            } else {
                //插入在最后一个点之前
                this._pickPoints.splice(this._pickPoints.length - 1, 0, pickPos)
            }

            this.updateRegion();

        }, Cesium.ScreenSpaceEventType.LEFT_DOWN)

        // 鼠标移动
        this._handler.setInputAction((movement: any) => {
            if (!this._isActive) return
            if (this._pickPoints.length > 2) {
                const pickPos = this._viewer.scene.pickPosition(movement.endPosition)
                this._pickPoints[this._pickPoints.length - 1] = pickPos
            }
            this.updateRegion();
        }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

        // 鼠标释放
        this._handler.setInputAction(() => {
            if (!this._isActive) return

            if (this._pickAreaRegion) {
                this._viewer.entities.remove(this._pickAreaRegion)
                this._pickAreaRegion = null
            }else
            {
                return;
            }
            

            //拷贝一份数据
            const pickPoints= Cesium.clone(this._pickPoints)
            this.OnPickRectangleFinish?.(pickPoints)
            this._pickPoints.length = 0

        }, Cesium.ScreenSpaceEventType.RIGHT_UP)
    }

    updateRegion = () => {

        if (this._pickPoints.length < 3) return;

        if (!this._pickAreaRegion) {
            this._pickAreaRegion = this._viewer.entities.add({
                polygon: {
                    hierarchy: this._pickPoints,
                    material: Cesium.Color.YELLOW.withAlpha(0.5)
                }
            });

        } else {

          this._pickAreaRegion.polygon.hierarchy = this._pickPoints;
        }
    }
}
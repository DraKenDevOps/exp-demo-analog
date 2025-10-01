import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import * as faceapi from "face-api.js";
import { ButtonModule } from "primeng/button";
import { MessageService } from "primeng/api";
import { FileUpload, FileUploadEvent } from "primeng/fileupload";
import { ToastModule } from "primeng/toast";
// import * as tf from "@tensorflow/tfjs";

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 480;

@Component({
    selector: "app-home",
    templateUrl: "./index.page.html",
    imports: [FileUpload, ToastModule, ButtonModule],
    providers: [MessageService]
})
export default class HomeComponent implements OnInit {
    @ViewChild("imageCanvas", { static: true })
    canvasRef!: ElementRef<HTMLCanvasElement>;
    @ViewChild("imageInput", { static: true })
    imageInput!: ElementRef<HTMLInputElement>;

    constructor(private messageService: MessageService) {}

    onUpload(event: FileUploadEvent) {
        console.log(event)
        this.messageService.add({ severity: "info", summary: "Success", detail: "File Uploaded with Basic Mode" });
    }

    ngOnInit() {
        console.time("[INFO] Load face models");
        // console.log({ tf_backend: tf.getBackend() })
        Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri("https://bis.laogw.la:8443/models"),
            faceapi.nets.faceRecognitionNet.loadFromUri("https://bis.laogw.la:8443/models"),
            faceapi.nets.faceLandmark68Net.loadFromUri("https://bis.laogw.la:8443/models"),
            faceapi.nets.ssdMobilenetv1.loadFromUri("https://bis.laogw.la:8443/models"),
            faceapi.nets.faceExpressionNet.loadFromUri("https://bis.laogw.la:8443/models")
        ])
            .then(() => console.timeEnd("[INFO] Load face models"))
            .catch((error) => console.error("[ERROR] Failed to load face models", error));
    }
    imageInputChange(e: Event) {
        const target = e.target as HTMLInputElement;
        if (target.files) {
            const file = target.files.item(0);
            if (file) {
                if (file.type.startsWith("image/")) {
                    const reader = new FileReader();
                    reader.onload = (e: ProgressEvent<FileReader>) => {
                        const dataUrl = e.target?.result as string;
                        this.loadImageOnCanvas(dataUrl);
                        this.faceDetect(dataUrl);
                    };
                    reader.readAsDataURL(file);
                }
            }
        }
    }

    private loadImageOnCanvas(dataUrl: string) {
        const canvas = this.canvasRef.nativeElement;
        const ctx = canvas.getContext("2d");

        ctx?.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        if (ctx) {
            const img = new Image();
            img.onload = () => this.drawScaledImage(ctx, img);
            img.src = dataUrl;
        }
    }

    async faceDetect(dataUrl: string) {
        // if (!this.canvasRef) return;
        // if (!this.canvasRef.nativeElement) return;
        // const ctx = this.canvasRef.nativeElement.getContext("2d");
        // if (!ctx) return;
        // ctx.scale(-1, 1);
        // const displaySize = {
        //     width: this.canvasRef.nativeElement.width,
        //     height: this.canvasRef.nativeElement.height
        // };
        // faceapi.matchDimensions(this.canvasRef.nativeElement, displaySize);

        console.log("Start face detection");
        const img = await faceapi.fetchImage(dataUrl);

        console.time("Face detect");
        const opts = new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.6 })
        const result = await faceapi.detectSingleFace(img, opts).withFaceLandmarks().withFaceDescriptor();
        console.timeEnd("Face detect");
        if (!result) return;

        // const resize = faceapi.resizeResults(result, displaySize);
        // ctx.clearRect(0, 0, displaySize.width, displaySize.height);
        // faceapi.draw.drawDetections(this.canvasRef.nativeElement, resize);

        let vector = [] as Array<number>;

        const detection = {
            imageDims: {
                width: 0,
                height: 0
            },
            score: 0,
            box: {
                x: 0,
                y: 0,
                width: 0,
                height: 0,
                area: 0,
                top: 0,
                topLeft: 0,
                topRight: 0,
                bottom: 0,
                bottomLeft: 0,
                bottomRight: 0,
                left: 0,
                right: 0
            }
        };

        if (result.detection) {
            detection.imageDims.width = result.detection.imageDims.width;
            detection.imageDims.height = result.detection.imageDims.height;
            detection.score = result.detection.score;
            detection.box.x = result.detection.box.x;
            detection.box.y = result.detection.box.y;
            detection.box.width = result.detection.box.width;
            detection.box.height = result.detection.box.height;
            detection.box.area = result.detection.box.area;
            detection.box.bottom = result.detection.box.bottom;
            detection.box.left = result.detection.box.left;
            detection.box.right = result.detection.box.right;
            detection.box.top = result.detection.box.top;
        }

        const landmarks = {
            imgDims: {
                width: 0,
                height: 0
            },
            shift: {
                x: 0,
                y: 0
            },
            position: [] as Array<{ x: number; y: number }>
        };

        if (result.landmarks) {
            landmarks.imgDims.width = result.landmarks.imageWidth;
            landmarks.imgDims.height = result.landmarks.imageHeight;
            landmarks.shift.x = result.landmarks.shift.x;
            landmarks.shift.y = result.landmarks.shift.y;
            landmarks.position = result.landmarks.positions.map((pos) => {
                return {
                    x: pos.x,
                    y: pos.y
                };
            });
        }

        if (result.descriptor) vector.push(...Array.from(result.descriptor));

        console.log({
            detection,
            landmarks,
            vector
        });

        console.log("end face detection");
    }

    drawScaledImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
        const imgWidth = img.width;
        const imgHeight = img.height;

        const ratio = Math.min(CANVAS_WIDTH / imgWidth, CANVAS_HEIGHT / imgHeight);

        const newWidth = imgWidth * ratio;
        const newHeight = imgHeight * ratio;

        const offsetX = (CANVAS_WIDTH - newWidth) / 2;
        const offsetY = (CANVAS_HEIGHT - newHeight) / 2;

        ctx.drawImage(img, offsetX, offsetY, newWidth, newHeight);
    }

    resetAll() {
        const canvas: HTMLCanvasElement = this.canvasRef.nativeElement;
        const ctx = canvas.getContext("2d");

        if (ctx) {
            ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
            ctx.fillStyle = "#f5f5f5";
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        }

        if (this.imageInput) if (this.imageInput.nativeElement) this.imageInput.nativeElement.value = "";
        console.log("Canvas and Input have been reset.");
    }
}

/**
 * 图片无损缩放工具
 * 支持选择本地图片，按比例缩放，并下载处理后的图片
 */

class ImageResizer {
    constructor() {
        // DOM 元素
        this.uploadSection = document.getElementById('uploadSection');
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.editorSection = document.getElementById('editorSection');
        this.previewImage = document.getElementById('previewImage');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');

        // 信息显示
        this.fileNameEl = document.getElementById('fileName');
        this.originalSizeEl = document.getElementById('originalSize');
        this.fileSizeEl = document.getElementById('fileSize');
        this.outputWidthEl = document.getElementById('outputWidth');
        this.outputHeightEl = document.getElementById('outputHeight');
        this.outputFileSizeEl = document.getElementById('outputFileSize');

        // 防抖定时器
        this.estimateTimer = null;

        // 控制元素
        // Mode Switcher
        this.modeResizeBtn = document.getElementById('modeResizeBtn');
        this.modeAvatarBtn = document.getElementById('modeAvatarBtn');
        this.settingsTitle = document.getElementById('settingsTitle');
        this.resizeControls = document.getElementById('resizeControls');
        this.avatarControls = document.getElementById('avatarControls');

        // Resize Mode Controls
        this.scaleSlider = document.getElementById('scaleSlider');
        this.scaleInput = document.getElementById('scaleInput');
        this.presetBtns = document.querySelectorAll('.preset-btn');
        
        // Avatar Mode Controls
        this.avatarShapeRadios = document.querySelectorAll('input[name="avatarShape"]');
        this.avatarSizeBtns = document.querySelectorAll('.avatar-size-btn');

        // Common Controls
        this.formatRadios = document.querySelectorAll('input[name="format"]');
        this.qualityGroup = document.getElementById('qualityGroup');
        this.qualitySlider = document.getElementById('qualitySlider');
        this.qualityValue = document.getElementById('qualityValue');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.changeImageBtn = document.getElementById('changeImageBtn');

        // 状态
        this.originalImage = null;
        this.originalFileName = '';
        this.scale = 100;
        this.format = 'image/png';
        this.quality = 0.92;
        
        // New State
        this.mode = 'resize'; // 'resize' or 'avatar'
        this.avatarShape = 'circle'; // 'circle' or 'square'
        this.avatarSize = 256;

        this.init();
    }

    init() {
        // 上传区域事件
        this.uploadArea.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // 拖拽事件
        this.uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.uploadArea.addEventListener('drop', (e) => this.handleDrop(e));

        // 模式切换
        this.modeResizeBtn.addEventListener('click', () => this.switchMode('resize'));
        this.modeAvatarBtn.addEventListener('click', () => this.switchMode('avatar'));

        // 缩放控制
        this.scaleSlider.addEventListener('input', (e) => this.updateScale(e.target.value));
        this.scaleInput.addEventListener('input', (e) => this.updateScale(e.target.value));
        this.scaleInput.addEventListener('blur', () => this.validateScaleInput());

        // 预设按钮
        this.presetBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const scale = parseInt(btn.dataset.scale);
                this.updateScale(scale);
            });
        });

        // 头像形状选择
        this.avatarShapeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => this.updateAvatarShape(e.target.value));
        });

        // 头像尺寸选择
        this.avatarSizeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const size = parseInt(btn.dataset.size);
                this.updateAvatarSize(size);
            });
        });

        // 格式选择
        this.formatRadios.forEach(radio => {
            radio.addEventListener('change', (e) => this.updateFormat(e.target.value));
        });

        // 质量滑块
        this.qualitySlider.addEventListener('input', (e) => this.updateQuality(e.target.value));

        // 下载按钮
        this.downloadBtn.addEventListener('click', () => this.downloadImage());

        // 更换图片按钮
        this.changeImageBtn.addEventListener('click', () => this.fileInput.click());
    }

    switchMode(mode) {
        if (this.mode === mode) return;
        this.mode = mode;

        // update buttons
        this.modeResizeBtn.classList.toggle('active', mode === 'resize');
        this.modeAvatarBtn.classList.toggle('active', mode === 'avatar');

        // update controls visibility
        if (mode === 'resize') {
            this.settingsTitle.textContent = '缩放设置';
            this.resizeControls.classList.remove('hidden');
            this.avatarControls.classList.add('hidden');
            this.previewImage.classList.remove('is-circle');
            this.updateScale(this.scale); // refresh output size
        } else {
            this.settingsTitle.textContent = '头像设置';
            this.resizeControls.classList.add('hidden');
            this.avatarControls.classList.remove('hidden');
            // Apply current shape class
            if (this.avatarShape === 'circle') {
                this.previewImage.classList.add('is-circle');
            } else {
                this.previewImage.classList.remove('is-circle');
            }
            this.updateAvatarSize(this.avatarSize); // refresh output size
        }

        // recalculate file size
        this.scheduleEstimateFileSize();
    }

    updateAvatarShape(shape) {
        this.avatarShape = shape;
        if (shape === 'circle') {
            this.previewImage.classList.add('is-circle');
        } else {
            this.previewImage.classList.remove('is-circle');
        }
        this.scheduleEstimateFileSize();
    }

    updateAvatarSize(size) {
        this.avatarSize = size;
        
        // update buttons state
        this.avatarSizeBtns.forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.size) === size);
        });

        // update display
        this.outputWidthEl.textContent = size;
        this.outputHeightEl.textContent = size;

        this.scheduleEstimateFileSize();
    }

    handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        this.uploadArea.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        this.uploadArea.classList.remove('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        this.uploadArea.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type.startsWith('image/')) {
            this.loadImage(files[0]);
        }
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            this.loadImage(file);
        }
    }

    loadImage(file) {
        this.originalFileName = file.name;
        const fileSize = this.formatFileSize(file.size);

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.originalImage = img;
                this.previewImage.src = e.target.result;

                // 更新信息显示
                this.fileNameEl.textContent = this.truncateFileName(file.name, 20);
                this.originalSizeEl.textContent = `${img.naturalWidth} × ${img.naturalHeight}`;
                this.fileSizeEl.textContent = fileSize;

                // 重置
                if (this.mode === 'resize') {
                    this.updateScale(100);
                } else {
                    this.updateAvatarSize(this.avatarSize);
                }

                // 显示编辑区域
                this.uploadSection.classList.add('hidden');
                this.editorSection.classList.remove('hidden');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    updateScale(value) {
        if (this.mode === 'avatar') return; // Should allow switching back while in avatar mode, but slider updates shouldn't happen
        
        // 限制范围
        value = Math.max(10, Math.min(200, parseInt(value) || 100));
        this.scale = value;

        // 更新 UI
        this.scaleSlider.value = value;
        this.scaleInput.value = value;

        // 更新预设按钮状态
        this.presetBtns.forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.scale) === value);
        });

        // 更新输出尺寸
        if (this.originalImage) {
            const newWidth = Math.round(this.originalImage.naturalWidth * value / 100);
            const newHeight = Math.round(this.originalImage.naturalHeight * value / 100);
            this.outputWidthEl.textContent = newWidth;
            this.outputHeightEl.textContent = newHeight;

            // 预估文件大小（使用防抖）
            this.scheduleEstimateFileSize();
        }
    }

    validateScaleInput() {
        let value = parseInt(this.scaleInput.value) || 100;
        value = Math.max(10, Math.min(200, value));
        this.updateScale(value);
    }

    updateFormat(format) {
        this.format = format;

        // PNG 是无损的，不需要质量设置
        if (format === 'image/png') {
            this.qualityGroup.classList.add('hidden');
        } else {
            this.qualityGroup.classList.remove('hidden');
        }

        // 重新预估文件大小
        this.scheduleEstimateFileSize();
    }

    updateQuality(value) {
        this.quality = parseInt(value) / 100;
        this.qualityValue.textContent = `${value}%`;

        // 重新预估文件大小
        this.scheduleEstimateFileSize();
    }

    scheduleEstimateFileSize() {
        // 清除之前的定时器
        if (this.estimateTimer) {
            clearTimeout(this.estimateTimer);
        }

        // 显示计算中状态
        this.outputFileSizeEl.textContent = '计算中...';
        this.outputFileSizeEl.classList.add('calculating');

        // 使用防抖，避免频繁计算
        this.estimateTimer = setTimeout(() => {
            this.estimateFileSize();
        }, 150);
    }

    estimateFileSize() {
        if (!this.originalImage) return;

        this.processImageToCanvas();

        // 转换为 blob 来获取准确的文件大小
        this.canvas.toBlob((blob) => {
            if (blob) {
                this.outputFileSizeEl.textContent = '≈ ' + this.formatFileSize(blob.size);
                this.outputFileSizeEl.classList.remove('calculating');
            }
        }, this.format, this.format === 'image/png' ? undefined : this.quality);
    }

    processImageToCanvas() {
        // 使用高质量缩放
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';

        if (this.mode === 'resize') {
            const newWidth = Math.round(this.originalImage.naturalWidth * this.scale / 100);
            const newHeight = Math.round(this.originalImage.naturalHeight * this.scale / 100);

            this.canvas.width = newWidth;
            this.canvas.height = newHeight;
            this.ctx.drawImage(this.originalImage, 0, 0, newWidth, newHeight);
        } else {
            // Avatar Mode
            const size = this.avatarSize;
            this.canvas.width = size;
            this.canvas.height = size;

            // Calculate crop (center crop)
            const imgWidth = this.originalImage.naturalWidth;
            const imgHeight = this.originalImage.naturalHeight;
            const minDim = Math.min(imgWidth, imgHeight);
            
            const sx = (imgWidth - minDim) / 2;
            const sy = (imgHeight - minDim) / 2;

            if (this.avatarShape === 'circle') {
                this.ctx.beginPath();
                this.ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
                this.ctx.closePath();
                this.ctx.clip();
            }

            this.ctx.drawImage(this.originalImage, sx, sy, minDim, minDim, 0, 0, size, size);
        }
    }

    downloadImage() {
        if (!this.originalImage) return;

        this.processImageToCanvas();

        // 获取图片数据
        let dataUrl;
        if (this.format === 'image/png') {
            dataUrl = this.canvas.toDataURL('image/png');
        } else {
            dataUrl = this.canvas.toDataURL(this.format, this.quality);
        }

        // 创建下载链接
        const link = document.createElement('a');
        const extension = this.format.split('/')[1];
        const baseName = this.originalFileName.replace(/\.[^/.]+$/, '');
        let suffix = '';
        if (this.mode === 'resize') {
            suffix = `_${this.scale}%`;
        } else {
            suffix = `_avatar_${this.avatarSize}`;
        }
        
        link.download = `${baseName}${suffix}.${extension}`;
        link.href = dataUrl;
        link.click();
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    truncateFileName(name, maxLength) {
        if (name.length <= maxLength) return name;
        const ext = name.split('.').pop();
        const baseName = name.slice(0, name.length - ext.length - 1);
        const truncatedBase = baseName.slice(0, maxLength - ext.length - 4) + '...';
        return truncatedBase + '.' + ext;
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new ImageResizer();
});

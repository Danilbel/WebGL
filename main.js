'use strict';

let gl;                         // The webgl context.
let surface;                    // A surface model
let shProgram;                  // A shader program
let spaceball;                  // A SimpleRotator object that lets the user rotate the view by mouse.

// Parameters for Kiss surface
const zStart = document.getElementById('zStart');
const zStep = document.getElementById('zStep');
const angleStep = document.getElementById('angleStep');

let countHorizontalLines, countVerticalLines;

[zStart, zStep, angleStep].forEach((el) =>
    el.addEventListener('change', () => {
        redrawSurface();
    })
);

// Redraw the surface
function redrawSurface() {
    surface.BufferData(CreateSurfaceData());
    draw();
}

//Reset parameters to default
function resetParameters() {
    zStart.value = -1;
    zStep.value = 0.05;
    angleStep.value = 10;
    redrawSurface();
}

// Convert degrees to radians
function deg2rad(angle) {
    return angle * Math.PI / 180;
}

// Parametric equations
// x = z^2 * sqrt(1 - z) * cos(u)
// y = z^2 * sqrt(1 - z) * sin(u)
// z = z
const X = (z, u) => {
    if (1 - z < 0) return 0; // Avoid NaN for z > 1
    return Math.pow(z, 2) * Math.sqrt(1 - z) * Math.cos(u);
};

const Y = (z, u) => {
    if (1 - z < 0) return 0; // Avoid NaN for z > 1
    return Math.pow(z, 2) * Math.sqrt(1 - z) * Math.sin(u);
};


// Constructor
function Model(name) {
    this.name = name;
    this.horizontalBuffer = gl.createBuffer();
    this.verticalBuffer = gl.createBuffer();
    this.horizontalVertices = [];
    this.verticalVertices = [];

    this.BufferData = function (surfaceData) {
        // Storing horizontal lines
        this.horizontalVertices = surfaceData.horizontal;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.horizontalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.horizontalVertices), gl.STREAM_DRAW);

        // Storing vertical lines
        this.verticalVertices = surfaceData.vertical;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.verticalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.verticalVertices), gl.STREAM_DRAW);
    };

    this.Draw = function () {
        // Drawing horizontal lines
        gl.bindBuffer(gl.ARRAY_BUFFER, this.horizontalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        for (let i = 0; i < countHorizontalLines; i++) {
            let start = countVerticalLines * i;
            gl.drawArrays(gl.LINE_STRIP, start, countVerticalLines);
        }

        // Drawing vertical lines
        gl.bindBuffer(gl.ARRAY_BUFFER, this.verticalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        for (let i = 0; i < countVerticalLines; i++) {
            let start = countHorizontalLines * i;
            gl.drawArrays(gl.LINE_STRIP, start, countHorizontalLines);
        }
    };
}

// Constructor
function ShaderProgram(name, program) {

    this.name = name;
    this.prog = program;

    // Location of the attribute variable in the shader program.
    this.iAttribVertex = -1;
    // Location of the uniform specifying a color for the primitive.
    this.iColor = -1;
    // Location of the uniform matrix representing the combined transformation.
    this.iModelViewProjectionMatrix = -1;

    this.Use = function() {
        gl.useProgram(this.prog);
    }
}


/* Draws a colored cube, along with a set of coordinate axes.
 * (Note that the use of the above drawPrimitive function is not an efficient
 * way to draw with WebGL.  Here, the geometry is so simple that it doesn't matter.)
 */
function draw() {
    gl.clearColor(0,0,0,1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    /* Set the values of the projection transformation */
    let projection = m4.perspective(Math.PI/8, 1, 8, 12);

    /* Get the view matrix from the SimpleRotator object.*/
    let modelView = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707,0.707,0], 0.7);
    let translateToPointZero = m4.translation(0,0,-10);

    let matAccum0 = m4.multiply(rotateToPointZero, modelView );
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0 );

    /* Multiply the projection matrix times the modelview matrix to give the
       combined transformation matrix, and send that to the shader program. */
    let modelViewProjection = m4.multiply(projection, matAccum1 );

    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection );

    /* Draw the six faces of a cube, with different colors. */
    gl.uniform4fv(shProgram.iColor, [1,1,0,1] );

    surface.Draw();
}

function CreateSurfaceData() {
    let horizontalVertices = [];
    let verticalVertices = [];

    countHorizontalLines = 0;
    countVerticalLines = 0;

    let zStartValue = parseFloat(zStart.value);
    let angleStepRad = deg2rad(parseFloat(angleStep.value));
    let zStepValue = parseFloat(zStep.value);

    for (let z = zStartValue; z <= 1; z = +(z + zStepValue).toFixed(4)) {
        for (let u = 0; u <= 2 * Math.PI + 0.001; u += angleStepRad) {
            let x = X(z, u);
            let y = Y(z, u);
            horizontalVertices.push(x, y, z);
        }
        countHorizontalLines++;
    }

    for (let u = 0; u <= 2 * Math.PI + 0.001; u += angleStepRad) {
        for (let z = zStartValue; z <= 1; z = +(z + zStepValue).toFixed(4)) {

            let x = X(z, u);
            let y = Y(z, u);
            verticalVertices.push(x, y, z);
        }
        countVerticalLines++;
    }

    return {
        horizontal: horizontalVertices,
        vertical: verticalVertices
    };
}


/* Initialize the WebGL context. Called from init() */
function initGL() {
    let prog = createProgram( gl, vertexShaderSource, fragmentShaderSource );

    shProgram = new ShaderProgram('Basic', prog);
    shProgram.Use();

    shProgram.iAttribVertex              = gl.getAttribLocation(prog, "vertex");
    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(prog, "ModelViewProjectionMatrix");
    shProgram.iColor                     = gl.getUniformLocation(prog, "color");

    surface = new Model('Surface');
    surface.BufferData(CreateSurfaceData());

    gl.enable(gl.DEPTH_TEST);
}


/* Creates a program for use in the WebGL context gl, and returns the
 * identifier for that program.  If an error occurs while compiling or
 * linking the program, an exception of type Error is thrown.  The error
 * string contains the compilation or linking error.  If no error occurs,
 * the program identifier is the return value of the function.
 * The second and third parameters are strings that contain the
 * source code for the vertex shader and for the fragment shader.
 */
function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader( gl.VERTEX_SHADER );
    gl.shaderSource(vsh,vShader);
    gl.compileShader(vsh);
    if ( ! gl.getShaderParameter(vsh, gl.COMPILE_STATUS) ) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
    }
    let fsh = gl.createShader( gl.FRAGMENT_SHADER );
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if ( ! gl.getShaderParameter(fsh, gl.COMPILE_STATUS) ) {
        throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog,vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if ( ! gl.getProgramParameter( prog, gl.LINK_STATUS) ) {
        throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}


/**
 * initialization function that will be called when the page has loaded
 */
function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if ( ! gl ) {
            throw "Browser does not support WebGL";
        }
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();  // initialize the WebGL graphics context
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize the WebGL graphics context: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);

    draw();
}

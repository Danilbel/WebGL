'use strict';

let gl; // The webgl context.
let surface; // A surface model
let shProgram; // A shader program
let spaceball; // A SimpleRotator object that lets the user rotate the view by mouse.

// Links to the inputs
let zStart_input, u_slider, v_slider;

// Constructor
function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;

    this.iAttribVertex = -1;
    this.iAttribTexCoords = -1;
    this.iAttribNormal = -1;
    this.iAttribTangent = -1;

    this.iModelViewProjectionMatrix = -1;
    this.iModelViewMatrix = -1;
    this.iNormalMatrix = -1;

    this.iTMU0 = -1;
    this.iTMU1 = -1;
    this.iTMU2 = -1;

    this.iLightPosition = -1;
    this.iAmbientLightColor = -1;
    this.iDiffuseLightColor = -1;
    this.iSpecularLightColor = -1;

    this.Use = function () {
        gl.useProgram(this.prog);
    };
}

function redraw() {
    let data = {};
    CreateSurfaceData(data);
    surface.BufferData(data.verticesF32, data.indicesU16, data.texcoordsF32, data.normalsF32, data.tangentsF32);
    draw();
}

function resetParameters() {
    zStart_input.value = -1.0;
    u_slider.value = 50;
    v_slider.value = 50;
    redraw();
}

/* Draws a colored cube, along with a set of coordinate axes.
 * (Note that the use of the above drawPrimitive function is not an efficient
 * way to draw with WebGL.  Here, the geometry is so simple that it doesn't matter.)
 */
function draw() {
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    let projection = m4.perspective(Math.PI / 4, 1, 0.1, 100);
    let modelView = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707, 0.707, 0], 0.7);
    let translateToPointZero = m4.translation(0, 0, -4); // Трохи відсунемо камеру

    let matAccum0 = m4.multiply(rotateToPointZero, modelView);
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0);

    let modelViewProjection = m4.multiply(projection, matAccum1);

    // Normal Matrix
    let normalMatrix = m4.inverse(matAccum1);
    normalMatrix = m4.transpose(normalMatrix);

    let lightViewPos = [5, 5, 5];

    shProgram.Use();

    // Uuniform variables for the shaders
    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, matAccum1);
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection);
    gl.uniformMatrix4fv(shProgram.iNormalMatrix, false, normalMatrix);

    gl.uniform3fv(shProgram.iLightPosition, lightViewPos);
    gl.uniform3f(shProgram.iAmbientLightColor, 0.2, 0.2, 0.2);
    gl.uniform3f(shProgram.iDiffuseLightColor, 0.9, 0.9, 0.9);
    gl.uniform3f(shProgram.iSpecularLightColor, 1.0, 1.0, 1.0);

    gl.uniform1i(shProgram.iTMU0, 0);
    gl.uniform1i(shProgram.iTMU1, 1);
    gl.uniform1i(shProgram.iTMU2, 2);

    surface.Draw();
}

/* Initialize the WebGL context. Called from init() */
function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);

    shProgram = new ShaderProgram('Texturing', prog);
    shProgram.Use();

    // Location of the attribute
    shProgram.iAttribVertex = gl.getAttribLocation(prog, 'a_VertexPosition');
    shProgram.iAttribTexCoords = gl.getAttribLocation(prog, 'a_TexCoord');
    shProgram.iAttribNormal = gl.getAttribLocation(prog, 'a_VertexNormal');
    shProgram.iAttribTangent = gl.getAttribLocation(prog, 'a_VertexTangent');

    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(prog, 'ModelViewProjectionMatrix');
    shProgram.iModelViewMatrix = gl.getUniformLocation(prog, 'ModelViewMatrix');
    shProgram.iNormalMatrix = gl.getUniformLocation(prog, 'NormalMatrix');

    shProgram.iLightPosition = gl.getUniformLocation(prog, 'u_LightPosition');
    shProgram.iAmbientLightColor = gl.getUniformLocation(prog, 'u_AmbientLightColor');
    shProgram.iDiffuseLightColor = gl.getUniformLocation(prog, 'u_DiffuseLightColor');
    shProgram.iSpecularLightColor = gl.getUniformLocation(prog, 'u_SpecularLightColor');

    shProgram.iTMU0 = gl.getUniformLocation(prog, 'iTMU0');
    shProgram.iTMU1 = gl.getUniformLocation(prog, 'iTMU1');
    shProgram.iTMU2 = gl.getUniformLocation(prog, 'iTMU2');

    surface = new Model('Surface');

    surface.idTextureDiffuse = LoadTexture('./textures/diffuse.png');
    surface.idTextureSpecular = LoadTexture('./textures/specular.png');
    surface.idTextureNormal = LoadTexture('./textures/normal.png');

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.2, 0.2, 0.2, 1);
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
    let vsh = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vsh, vShader);
    gl.compileShader(vsh);
    if (!gl.getShaderParameter(vsh, gl.COMPILE_STATUS)) {
        throw new Error('Error in vertex shader:  ' + gl.getShaderInfoLog(vsh));
    }
    let fsh = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if (!gl.getShaderParameter(fsh, gl.COMPILE_STATUS)) {
        throw new Error('Error in fragment shader:  ' + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog, vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error('Link error in program:  ' + gl.getProgramInfoLog(prog));
    }
    return prog;
}

/**
 * initialization function that will be called when the page has loaded
 */
function init() {
    zStart_input = document.getElementById('zStart');
    u_slider = document.getElementById('uSlider');
    v_slider = document.getElementById('vSlider');

    let canvas;
    try {
        canvas = document.getElementById('webglcanvas');
        gl = canvas.getContext('webgl');
        if (!gl) {
            throw 'Browser does not support WebGL';
        }
    } catch (e) {
        document.getElementById('canvas-holder').innerHTML = '<p>Sorry, could not get a WebGL graphics context.</p>';
        return;
    }
    try {
        initGL(); // initialize the WebGL graphics context
    } catch (e) {
        document.getElementById('canvas-holder').innerHTML =
            '<p>Sorry, could not initialize the WebGL graphics context: ' + e + '</p>';
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);

    [zStart_input, u_slider, v_slider].forEach((el) => {
        el.addEventListener('input', redraw);
    });

    redraw();
}

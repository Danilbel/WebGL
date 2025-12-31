'use strict';

// p: an array of xyz vertex coords
// t: an array of uv tex coords
function Vertex(p, t) {
    this.p = p; // position [x,y,z]
    this.t = t; // texture coords [u,v]
    this.normal = [0, 0, 0];
    this.tangent = [0, 0, 0];
}

function Triangle(v0, v1, v2) {
    this.v0 = v0;
    this.v1 = v1;
    this.v2 = v2;
    // this.normal = [];
    // this.tangent = [];
}

// Model Constructor function
function Model(name) {
    this.name = name;
    this.iVertexBuffer = gl.createBuffer();
    this.iTexCoordsBuffer = gl.createBuffer();
    this.iNormalBuffer = gl.createBuffer();
    this.iTangentBuffer = gl.createBuffer();
    this.iIndexBuffer = gl.createBuffer();
    this.count = 0;

    this.idTextureDiffuse = -1;
    this.idTextureSpecular = -1;
    this.idTextureNormal = -1;

    this.BufferData = function (vertices, indices, texCoords, normals, tangents) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, tangents, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        this.count = indices.length;
    };

    this.Draw = function () {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureDiffuse);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureSpecular);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTexCoords, 2, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTexCoords);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTangent, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTangent);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    };
}

function CreateSurfaceData(data) {
    const R_kiss = (z) => z * z * Math.sqrt(1.0 - z);

    // Parameters from the UI
    let zStart = parseFloat(document.getElementById('zStart').value);
    let zEnd = 1.0;
    let uDivs = parseInt(document.getElementById('uSlider').value);
    let vDivs = parseInt(document.getElementById('vSlider').value);

    let uStep = (zEnd - zStart) / uDivs;
    let vStep = (2 * Math.PI) / vDivs;

    let vertices = [];
    let triangles = [];

    // Generate vertices
    for (let i = 0; i <= uDivs; i++) {
        let z = zStart + i * uStep;
        let r = z >= 1.0 ? 0.0 : R_kiss(z);

        for (let j = 0; j <= vDivs; j++) {
            let v_angle = j * vStep;

            let x = r * Math.cos(v_angle);
            let y = r * Math.sin(v_angle);

            // Texture coordinates (UV)
            let u_tex = i / uDivs;
            let v_tex = j / vDivs;

            vertices.push(new Vertex([x, y, z], [u_tex, v_tex]));
        }
    }

    // Generate triangles
    for (let i = 0; i < uDivs; i++) {
        for (let j = 0; j < vDivs; j++) {
            let v0 = i * (vDivs + 1) + j;
            let v1 = v0 + 1;
            let v2 = (i + 1) * (vDivs + 1) + j;
            let v3 = v2 + 1;

            triangles.push(new Triangle(v0, v2, v1));
            triangles.push(new Triangle(v1, v2, v3));
        }
    }

    // Calculate normals and tangents
    for (let tri of triangles) {
        let v0 = vertices[tri.v0];
        let v1 = vertices[tri.v1];
        let v2 = vertices[tri.v2];

        let p0 = v0.p;
        let p1 = v1.p;
        let p2 = v2.p;

        // Edges of the triangle
        let deltaPos1 = m4.subtractVectors(p1, p0);
        let deltaPos2 = m4.subtractVectors(p2, p0);

        // UV delta
        let uv0 = v0.t;
        let uv1 = v1.t;
        let uv2 = v2.t;

        let deltaUV1 = [uv1[0] - uv0[0], uv1[1] - uv0[1]];
        let deltaUV2 = [uv2[0] - uv0[0], uv2[1] - uv0[1]];

        //Normal calculation
        let facetNormal = m4.normalize(m4.cross(deltaPos1, deltaPos2));

        //Accumulate normals
        m4.addVectors(v0.normal, facetNormal, v0.normal);
        m4.addVectors(v1.normal, facetNormal, v1.normal);
        m4.addVectors(v2.normal, facetNormal, v2.normal);

        // Tangent calculation
        let r = 1.0 / (deltaUV1[0] * deltaUV2[1] - deltaUV1[1] * deltaUV2[0] + 0.0001); // avoid div by zero
        let tangent = [
            (deltaUV2[1] * deltaPos1[0] - deltaUV1[1] * deltaPos2[0]) * r,
            (deltaUV2[1] * deltaPos1[1] - deltaUV1[1] * deltaPos2[1]) * r,
            (deltaUV2[1] * deltaPos1[2] - deltaUV1[1] * deltaPos2[2]) * r
        ];

        //Accumulate tangents
        m4.addVectors(v0.tangent, tangent, v0.tangent);
        m4.addVectors(v1.tangent, tangent, v1.tangent);
        m4.addVectors(v2.tangent, tangent, v2.tangent);
    }

    // Normalize and orthogonalize
    data.verticesF32 = new Float32Array(vertices.length * 3);
    data.texcoordsF32 = new Float32Array(vertices.length * 2);
    data.normalsF32 = new Float32Array(vertices.length * 3);
    data.tangentsF32 = new Float32Array(vertices.length * 3);

    for (let i = 0; i < vertices.length; i++) {
        data.verticesF32[i * 3 + 0] = vertices[i].p[0];
        data.verticesF32[i * 3 + 1] = vertices[i].p[1];
        data.verticesF32[i * 3 + 2] = vertices[i].p[2];

        data.texcoordsF32[i * 2 + 0] = vertices[i].t[0];
        data.texcoordsF32[i * 2 + 1] = vertices[i].t[1];

        //Gram-Schmidt orthogonalization (priioritize normal)
        //Normalize N
        let n = m4.normalize(vertices[i].normal);
        let t = vertices[i].tangent;

        //t = t - n * dot(n, t)
        let dotNT = m4.dot(n, t);
        let proj = m4.scaleVector(n, dotNT);
        let t_ortho = m4.subtractVectors(t, proj);

        //Normalize T
        t = m4.normalize(t_ortho);

        //Save N
        data.normalsF32[i * 3 + 0] = n[0];
        data.normalsF32[i * 3 + 1] = n[1];
        data.normalsF32[i * 3 + 2] = n[2];

        //Save T
        data.tangentsF32[i * 3 + 0] = t[0];
        data.tangentsF32[i * 3 + 1] = t[1];
        data.tangentsF32[i * 3 + 2] = t[2];
    }

    data.indicesU16 = new Uint16Array(triangles.length * 3);
    for (let i = 0; i < triangles.length; i++) {
        data.indicesU16[i * 3 + 0] = triangles[i].v0;
        data.indicesU16[i * 3 + 1] = triangles[i].v1;
        data.indicesU16[i * 3 + 2] = triangles[i].v2;
    }
}

function CreateSphere(model, radius) {
    let vertices = [];
    let texCoords = []; // stub
    let normals = [];   // stub
    let tangents = [];  // stub
    let indices = [];

    let latBands = 16;
    let longBands = 16;

    for (let lat = 0; lat <= latBands; lat++) {
        let theta = lat * Math.PI / latBands;
        let sinTheta = Math.sin(theta);
        let cosTheta = Math.cos(theta);

        for (let long = 0; long <= longBands; long++) {
            let phi = long * 2 * Math.PI / longBands;
            let sinPhi = Math.sin(phi);
            let cosPhi = Math.cos(phi);

            let x = cosPhi * sinTheta;
            let y = cosTheta;
            let z = sinPhi * sinTheta;

            vertices.push(radius * x, radius * y, radius * z);
            normals.push(x, y, z);
            tangents.push(0, 0, 0);
            texCoords.push(0, 0);
        }
    }

    for (let lat = 0; lat < latBands; lat++) {
        for (let long = 0; long < longBands; long++) {
            let first = (lat * (longBands + 1)) + long;
            let second = first + longBands + 1;
            indices.push(first, second, first + 1);
            indices.push(second, second + 1, first + 1);
        }
    }

    model.BufferData(
        new Float32Array(vertices),
        new Uint16Array(indices),
        new Float32Array(texCoords),
        new Float32Array(normals),
        new Float32Array(tangents)
    );
}
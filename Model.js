'use strict';

// p: an array of xyz vertex coords
// t: an array of uv tex coords
function Vertex(p) {
    this.p = p;
    this.normal = [0, 0, 0];
    // this.triangles = [];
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
    this.iIndexBuffer = gl.createBuffer();
    this.iNormalBuffer = gl.createBuffer();
    this.count = 0;

    this.BufferData = function (vertices, normals, indices) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        this.count = indices.length;
    };

    this.Draw = function () {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribNormal);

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
            vertices.push(new Vertex([x, y, z]));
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

    // Calculate normals (Facet Angle Weighted Average)
    for (let tri of triangles) {
        let v0 = vertices[tri.v0];
        let v1 = vertices[tri.v1];
        let v2 = vertices[tri.v2];

        let p0 = v0.p;
        let p1 = v1.p;
        let p2 = v2.p;

        let vecA = m4.subtractVectors(p1, p0);
        let vecB = m4.subtractVectors(p2, p0);

        let facetNormal = m4.normalize(m4.cross(vecA, vecB));

        let vecC = m4.subtractVectors(p0, p1);
        let vecD = m4.subtractVectors(p2, p1);

        let vecE = m4.subtractVectors(p0, p2);
        let vecF = m4.subtractVectors(p1, p2);

        const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

        let angle0 = Math.acos(clamp(m4.dot(m4.normalize(vecA), m4.normalize(vecB)), -1.0, 1.0));
        let angle1 = Math.acos(clamp(m4.dot(m4.normalize(vecC), m4.normalize(vecD)), -1.0, 1.0));
        let angle2 = Math.acos(clamp(m4.dot(m4.normalize(vecE), m4.normalize(vecF)), -1.0, 1.0));

        m4.addVectors(v0.normal, m4.scaleVector(facetNormal, angle0), v0.normal);
        m4.addVectors(v1.normal, m4.scaleVector(facetNormal, angle1), v1.normal);
        m4.addVectors(v2.normal, m4.scaleVector(facetNormal, angle2), v2.normal);
    }

    // Prepare data for GPU
    data.verticesF32 = new Float32Array(vertices.length * 3);
    data.normalsF32 = new Float32Array(vertices.length * 3);

    for (let i = 0; i < vertices.length; i++) {
        data.verticesF32[i * 3 + 0] = vertices[i].p[0];
        data.verticesF32[i * 3 + 1] = vertices[i].p[1];
        data.verticesF32[i * 3 + 2] = vertices[i].p[2];

        let n = m4.normalize(vertices[i].normal);

        data.normalsF32[i * 3 + 0] = n[0];
        data.normalsF32[i * 3 + 1] = n[1];
        data.normalsF32[i * 3 + 2] = n[2];
    }

    data.indicesU16 = new Uint16Array(triangles.length * 3);
    for (let i = 0; i < triangles.length; i++) {
        data.indicesU16[i * 3 + 0] = triangles[i].v0;
        data.indicesU16[i * 3 + 1] = triangles[i].v1;
        data.indicesU16[i * 3 + 2] = triangles[i].v2;
    }
}

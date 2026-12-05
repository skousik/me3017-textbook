% The surface f(x, y) = x^2 + y^2 + 3 and its tangent plane at (x0, y0).
% ME 3017, Unit 9.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

f = @(x, y) x.^2 + y.^2 + 3;
fx = @(x, y) 2*x;        % partial derivative with respect to x
fy = @(x, y) 2*y;        % partial derivative with respect to y
x0 = 2; y0 = 3;          % operating point

[X, Y] = meshgrid(linspace(-4, 4, 41));
[P, Q] = meshgrid(linspace(x0 - 1.5, x0 + 1.5, 9), linspace(y0 - 1.5, y0 + 1.5, 9));
plane = f(x0, y0) + fx(x0, y0)*(P - x0) + fy(x0, y0)*(Q - y0);

figure; hold on;
surf(X, Y, f(X, Y), "FaceColor", c.gold_light, "EdgeColor", c.gold_dark, "FaceAlpha", 0.8);
surf(P, Q, plane, "FaceColor", c.blue, "FaceAlpha", 0.4, "EdgeColor", c.blue);
plot3(x0, y0, f(x0, y0), "o", "Color", c.orange, "MarkerFaceColor", c.orange);
view(30, 30); grid on;
xlabel("$x$"); ylabel("$y$"); zlabel("$z$");

fprintf("f(2.1, 3.1): plane %.3f, exact %.3f\n", ...
    f(x0, y0) + fx(x0, y0)*0.1 + fy(x0, y0)*0.1, f(2.1, 3.1));

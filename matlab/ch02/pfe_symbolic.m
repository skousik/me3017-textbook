% Partial fractions and the inverse Laplace transform with the Symbolic Math Toolbox.
% Solves x'' + (p1 + p2) x' + p1*p2*x = 0 with x(0) = a, x'(0) = b.
% ME 3017, Unit 2.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

syms s
syms t positive              % declare time positive, or laplace/ilaplace may not simplify
p1 = sym(1);  p2 = sym(2);   % the poles are -p1 and -p2
a = sym(1);   b = sym(0);    % initial conditions

X = (a*s + (p1 + p2)*a + b)/((s + p1)*(s + p2));
disp("partial fractions:"); disp(partfrac(X, s))
x = simplify(ilaplace(X, s, t));
disp("solution:"); disp(x)

% laplace also works forward, for example on a delayed step:
syms tau positive
disp(laplace(heaviside(t - tau), t, s))      % exp(-s*tau)/s

figure;
fplot(x, [0 8]);
xlabel("time $t$ (s)"); ylabel("$x$");
